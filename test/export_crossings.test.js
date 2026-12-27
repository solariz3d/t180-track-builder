// export_crossings.test.js: node --test test/export_crossings.test.js. No effect of the hub goes by Assetto Corsa unseen: every file of the world that draws by a formula has a row that says what the game
// shows of it (src/export/look/crossings_rows.js), written against that very formula. When the first test is red, its lines say which file and what to do.
const test = require('node:test'), assert = require('node:assert/strict');
const { readRows, worldFiles, readWorld, wrong } = require('../src/export/look/crossings.js'), { openFormulas } = require('../src/export/look/formulas.js');
const rows = readRows(), files = worldFiles();
// a small world: { file: text }, its rows as they would have been written for `before`
const small = (now, before = now) => { const read = (w) => (f) => w[f] ?? null, was = openFormulas(read(before)), had = Object.keys(before).filter((f) => was.of(f)).map((f) => ({ file: f, how: 'missing', hub: 'a thing', game: 'nothing', mark: was.of(f).mark })); return wrong({ rows: had, files: Object.keys(now), read: read(now) }); };
const SAND = `import * as TSL from '../vendor/three.tsl.js';\nconst { mix, vec3, smoothstep } = TSL, PALE = [0.7, 0.5, 0.3];\nexport const sand = (P) => mix(vec3(...PALE), vec3(0.2, 0.1, 0.1), smoothstep(0, 1, P.y));\n`;

test('every effect of the hub has its row, written against the formula as it is', () => { const bad = wrong({ rows, files, read: readWorld }); assert.ok(!bad.length, `\n${bad.join('\n')}\n`); });
test('the hub is read at all: most of its places draw by a formula', () => assert.ok(rows.length > 120 && files.length > rows.length));

test('the kinds of ground put in without a row are told', () => { const bad = wrong({ rows: rows.filter((r) => r.file !== 'outside/grounds.js'), files, read: readWorld }); assert.equal(bad.length, 1); assert.match(bad[0], /^outside\/grounds\.js draws something new .* set outside\/grounds\.js/); });
test('the wind ripples put into the sand\'s old file are told', () => {
  const now = readWorld('outside/landskin.js'), before = now.split('\n').filter((l) => !/\bblown\b|\brun\(\[|const run = |wind\.(lean|tone|fine)/.test(l)).join('\n'); assert.notEqual(before, now);
  const old = openFormulas((f) => (f === 'outside/landskin.js' ? before : readWorld(f))).of('outside/landskin.js').mark, bad = wrong({ rows: rows.map((r) => (r.file === 'outside/landskin.js' ? { ...r, mark: old } : r)), files, read: readWorld });
  assert.equal(bad.length, 1); assert.match(bad[0], /^outside\/landskin\.js draws by a changed formula: .* look outside\/landskin\.js/);
});

test('a number inside a formula is a change', () => assert.equal(small({ 'a.js': SAND.replace('0.2, 0.1', '0.2, 0.3') }, { 'a.js': SAND }).length, 1));
test('a colour a formula names is a change, here or in the file it comes from', () => {
  assert.equal(small({ 'a.js': SAND.replace('0.7', '0.6') }, { 'a.js': SAND }).length, 1);
  const uses = SAND.replace(', PALE = [0.7, 0.5, 0.3]', '').replace("tsl.js';", "tsl.js';\nimport { PALE } from './colours.js';"), w = (n) => ({ 'a.js': uses, 'colours.js': `export const PALE = [${n}, 0.5, 0.3];` });
  assert.deepEqual(small(w(0.6), w(0.7)).map((s) => s.split(' ')[0]), ['a.js']);
});
test('a shader handed in, and a sum by its nodes\' own methods, are formulas too', () => { for (const s of ['export const f = (TSL, P) => TSL.sin(P.x);', 'export const f = (a) => a.mul(3);', 'const m = new THREE.MeshBasicNodeMaterial({ color: 3 });']) assert.equal(small({ 'a.js': s }, {}).length, 1, s); });
test('a thing turned each frame is an effect, a thing set down is not', () => {
  const place = (k) => `export function build(g) { g.position.set(${k}, 0, 0); g.rotation.y = ${k}; }`, turned = (k) => `${place(1)}\nout.tick = (dt, { camera }) => { t += dt; wheel.rotation.z = t * ${k}; };`;
  assert.equal(small({ 'a.js': turned(2) }, { 'a.js': turned(1) }).length, 1); assert.deepEqual(small({ 'a.js': place(2) }, { 'a.js': place(1) }), []);
});
test('work on loading, on comments and on the layout of the lines stays quiet', () => assert.deepEqual(small({ 'a.js': `// mix(1, 2, 3)\n${SAND.replace(/, /g, ',  ').replace(/\n/g, '\n\n')}/* vec3(9) */ const jobs = []; export async function load(url) { const r = await fetch(url); if (!r.ok) throw new Error(\`no \${url}\`); jobs.push(r); }\n` }, { 'a.js': SAND }), []));
test('the ends of the lines make no difference, in shader text neither', () => { const s = 'const f = wgslFn(`a\nb`), g = TSL.float(1);'; assert.deepEqual(small({ 'a.js': s.replace(/\n/g, '\r\n') }, { 'a.js': s }), []); });
test('a row whose file draws nothing any more, or is gone, is told', () => { assert.match(small({ 'a.js': 'export const n = 1;' }, { 'a.js': SAND })[0], /drop a\.js/); assert.match(small({}, { 'a.js': SAND })[0], /drop a\.js/); });
test('a row that names a part of the exporter which is not there is told', () => { const read = () => SAND, mark = openFormulas(read).of('a.js').mark; const bad = wrong({ rows: [{ file: 'a.js', how: 'stands in', hub: 'x', game: 'worldnowhere draws it' }].map((r) => ({ ...r, mark })), files: ['a.js'], read }); assert.equal(bad.length, 1); assert.match(bad[0], /worldnowhere\.js is not there/); });
test('a row without its words is told', () => { const read = () => SAND, mark = openFormulas(read).of('a.js').mark; assert.equal(wrong({ rows: [{ file: 'a.js', how: 'somehow', hub: '', game: '', mark }], files: ['a.js'], read }).length, 1); });
