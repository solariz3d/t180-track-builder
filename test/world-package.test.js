// world-package.test.js: node --test test/world-package.test.js
// tools/world-package.cjs: the map's one package, made from a small made-up folder and opened again by Windows' own tar.exe, as the hub does.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const { writePackage, pathOk } = require('../tools/world-package.cjs');
const TAR = path.join(process.env.SystemRoot || 'C:/Windows', 'System32/tar.exe');

function folder(t) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 't180-package-')), m = path.join(d, 't180b_desert');
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  for (const [p, b] of [['land.kn5', 'land '.repeat(40000)], ['noise.kn5', crypto.randomBytes(30000)], ['ui/ui_track.json', '{}'], ['data/empty.ini', '']]) { fs.mkdirSync(path.dirname(path.join(m, p)), { recursive: true }); fs.writeFileSync(path.join(m, p), b); }
  return { d, m };
}

test('the package opens again to the same files, and carries their sums and its own', { skip: fs.existsSync(TAR) ? false : 'no Windows tar here' }, async (t) => {
  const { d, m } = folder(t), out = path.join(d, 'map.zip');
  const r = await writePackage({ from: m, out, name: 'The Desert', version: '1' });
  const b = fs.readFileSync(out), end = b.subarray(b.length - 80).toString();
  assert.equal(end, `t180map1 sha256:${crypto.createHash('sha256').update(b.subarray(0, b.length - 80)).digest('hex')}`);
  assert.deepEqual([r.bytes, r.sha256], [b.length, end.slice(16)]);
  assert.deepEqual(JSON.parse(fs.readFileSync(`${out}.json`)), { format: 1, name: 'The Desert', version: '1', url: '', bytes: b.length, sha256: end.slice(16) });
  const into = path.join(d, 'into'); fs.mkdirSync(into);
  execFileSync(TAR, ['-xf', '../map.zip'], { cwd: into, windowsHide: true });
  const list = JSON.parse(fs.readFileSync(path.join(into, 't180map.json')));
  assert.equal(list.files.length, 4);
  for (const f of list.files) { const x = fs.readFileSync(path.join(into, 't180b_desert', f.path)); assert.ok(x.equals(fs.readFileSync(path.join(m, f.path)))); assert.equal(f.sha256, crypto.createHash('sha256').update(x).digest('hex')); }
  await writePackage({ from: m, out: path.join(d, 'again.zip'), name: 'The Desert', version: '1' });
  assert.ok(fs.readFileSync(path.join(d, 'again.zip')).equals(b), 'the same folder gives the same bytes');
  await assert.rejects(writePackage({ from: m, out, name: 'The Desert', version: '1' }), /nothing is written over/);
});

test('a name the hub would refuse, and a folder it laid in itself, are refused here', async (t) => {
  for (const bad of ['a b.kn5', '../x', 'nul.txt', 'a.', 'x\\y', '']) assert.equal(pathOk(bad), false, bad);
  const { d, m } = folder(t);
  fs.writeFileSync(path.join(m, '.t180b-map.json'), '{}');
  await assert.rejects(writePackage({ from: m, out: path.join(d, 'x.zip'), name: 'n', version: '1' }), /laid in or built by the app/);
  assert.equal(fs.existsSync(path.join(d, 'x.zip.part')), false);
});
