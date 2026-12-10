// world_mutation.test.js: node --test app/test/world_mutation.test.js. The world's stored-data half (L319 A, PROVE IT: the texture path and the car
// cache), each mutant ONE exact string replacement in a temporary copy of its module. The module's own test file is copied beside it with every
// relative require made absolute and the mutated module's require pointed at the copy, then run by `node --test`: the mutant is CAUGHT when that run
// fails. The CONTROL runs each test file against the unmutated copy, which must pass. A mutant whose string is not found exactly once is NOT APPLIED,
// and fails.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const WORLD = path.join(__dirname, '..', 'home', 'world');
const TESTS = { 'ddstex.js': 'world-dds.test.js', 'carcache.js': 'world-cache.test.js', 'kn5car.js': 'world-kn5.test.js' };

const MUTATIONS = [
  ['D1 DXT5 read as BC2', 'ddstex.js', "DXT5: 'bc3'", "DXT5: 'bc2'"],
  ['D2 a short level 0 kept, not refused', 'ddstex.js', 'if (i === 0) throw new DdsError', 'if (i === -1) throw new DdsError'],
  ['D3 whole-byte masks: red and blue swapped', 'ddstex.js', 'const [r, g, b, a] = at;', 'const [b, g, r, a] = at;'],
  ['D4 general masks: no scaling to 0..255', 'ddstex.js', "scale = masks.map((m, i) => (m ? 255 / (m >>> shift[i]) : 0))", 'scale = masks.map((m) => (m ? 1 : 0))'],
  ['D5 BC1 always four opaque colours', 'ddstex.js', "const four = c0 > c1 || format !== 'bc1';", 'const four = true;'],
  ['D6 a size not whole blocks uploaded compressed', 'ddstex.js', 'const whole = tex.width % 4 === 0 && tex.height % 4 === 0;', 'const whole = true;'],
  ['D7 BC uploaded where the adapter has none', 'ddstex.js', 'if (bc && whole) return', 'if (whole) return'],
  ['C1 a read under a folder since left is kept', 'carcache.js', 'if (mine === gen) kept.set(key, v); else drop(v);', 'kept.set(key, v);'],
  ['C2 a failed read stays in flight', 'carcache.js', '(e) => { if (flying.get(key) === p) flying.delete(key); failed++; throw e; }', '(e) => { failed++; throw e; }'],
  ['C3 an ask already in flight read again', 'carcache.js', 'if (flying.has(key)) return flying.get(key);', ''],
  ['C4 a new root keeps the old cars', 'carcache.js', 'gen++; flying.clear(); dropWhere(() => true);', 'gen++; flying.clear();'],
  ['K1 a skin file matched without its case folded', 'kn5car.js', 'const name = String(p).split(/[\\\\/]/).pop().toLowerCase();', 'const name = String(p).split(/[\\\\/]/).pop();'],
  ['K2 merged indices not moved past the vertices before', 'kn5car.js', 'g.indices[i + k] = x.indices[k] + v;', 'g.indices[i + k] = x.indices[k];'],
  ['K3 a hidden mesh merged and counted in the bounds', 'kn5car.js', '    if (!x.visible) continue;\n    if (!by.has', '    if (!by.has'],
];

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180-world-mut-'));
// a test file's copy: its relative requires absolute, and the module under test pointed at `mod` (its copy, mutated or not)
function testCopy(file, modName, mod) {
  const src = fs.readFileSync(path.join(__dirname, TESTS[modName]), 'utf8').replace(/require\('(\.\.?\/[^']+)'\)/g, (m, rel) => {
    const abs = path.resolve(__dirname, rel);
    return `require(${JSON.stringify(path.basename(abs) === modName && path.dirname(abs) === WORLD ? mod : abs)})`;
  });
  fs.writeFileSync(file, src);
}
function run(modName, modSrc, tag) {
  const mod = path.join(dir, `${tag}-${modName}`), t = path.join(dir, `${tag}-${TESTS[modName]}`);
  fs.writeFileSync(mod, modSrc); testCopy(t, modName, mod);
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;   // else the child reports to this runner and exits 0 whatever failed
  return spawnSync(process.execPath, ['--test', '--test-reporter=tap', t], { encoding: 'utf8', timeout: 60000, env });
}
for (const modName of Object.keys(TESTS)) {
  test(`CONTROL: ${TESTS[modName]} passes against an unmutated copy of ${modName}`, () => {
    const r = run(modName, fs.readFileSync(path.join(WORLD, modName), 'utf8'), 'control');
    assert.equal(r.status, 0, r.stdout.slice(-2000));
  });
}
for (const [name, modName, from, to] of MUTATIONS) {
  test(`mutant ${name}: applied, and CAUGHT`, (t) => {
    // LF before matching: a checkout with CRLF endings (core.autocrlf) must plant the same mutants (L320: K3's two-line anchor was NOT APPLIED there)
    const src = fs.readFileSync(path.join(WORLD, modName), 'utf8').replace(/\r\n/g, '\n'), n = src.split(from).length - 1;
    assert.equal(n, 1, `NOT APPLIED: the string occurs ${n} times in ${modName}`);
    const r = run(modName, src.replace(from, () => to), name.split(' ')[0]);
    const failed = (r.stdout.match(/^not ok \d+ - .*$/gm) || []).map((l) => l.replace(/^not ok \d+ - /, '').slice(0, 80));
    t.diagnostic(`${name}: caught by ${failed.length ? failed.join(' | ') : 'NOTHING'}`);
    assert.notEqual(r.status, 0, `${name} was NOT CAUGHT`);
  });
}
