// vendor_patches_digest.test.js: node --test test/vendor_patches_digest.test.js. Pins the patched vendored three.js files to the
// digests app/vendor/three/PATCHES.md records for them. Each file has two byte forms: the git blob (LF, what git stores and what a
// checkout with core.autocrlf=false or off Windows writes) and the CRLF form a Windows checkout with core.autocrlf=true writes (the
// form the installed app ships when it is built from such a checkout). PATCHES.md records both, each named, and this test reads the
// file as it is on disk, takes the blob's bytes from it (CRLF to LF), and checks every recorded digest.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DIR = path.join(__dirname, '..', 'app', 'vendor', 'three');
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const CR = 0x0d, LF = 0x0a;

// The blob's bytes from a file in either form: every CRLF becomes LF. A lone CR (one not before an LF) is refused, so a file that is
// neither form cannot pass as one.
function blobBytes(buf) {
  const out = Buffer.alloc(buf.length);
  let n = 0;
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] === CR) {
      if (buf[i + 1] !== LF) throw new Error(`a lone CR at byte ${i}: the file is neither the LF nor the CRLF form`);
      continue;
    }
    out[n++] = buf[i];
  }
  return out.subarray(0, n);
}
const crlfBytes = (lf) => Buffer.from(lf.toString('latin1').replace(/\n/g, '\r\n'), 'latin1');

// The digest table: a header row naming the two forms, then one row per file, `| \`<file>\` | sha256 \`<hex>\` | sha256 \`<hex>\` |`.
function recorded() {
  const md = fs.readFileSync(path.join(DIR, 'PATCHES.md'), 'utf8');
  const lines = md.split(/\r?\n/);
  const head = lines.findIndex((l) => /^\|\s*file\s*\|/.test(l));
  assert.ok(head >= 0, 'PATCHES.md has a digest table (a header row beginning "| file |")');
  const cols = lines[head].split('|').slice(1, -1).map((c) => c.trim());
  const lfCol = cols.findIndex((c) => /git blob/i.test(c) && /\bLF\b/.test(c));
  const crlfCol = cols.findIndex((c) => /checkout/i.test(c) && /\bCRLF\b/.test(c));
  assert.ok(lfCol > 0, `the table names a column for the git blob (LF) form; its columns are: ${cols.join(' / ')}`);
  assert.ok(crlfCol > 0, `the table names a column for the CRLF checkout form; its columns are: ${cols.join(' / ')}`);
  const rows = [];
  for (let i = head + 2; i < lines.length && lines[i].startsWith('|'); i++) {
    const c = lines[i].split('|').slice(1, -1).map((x) => x.trim());
    const file = /^`([^`]+)`$/.exec(c[0]);
    const hex = (s) => { const m = /^sha256 `([0-9a-f]{64})`$/.exec(s || ''); assert.ok(m, `PATCHES.md row ${i + 1}: "${s}" is not sha256 \`<64 hex>\``); return m[1]; };
    assert.ok(file, `PATCHES.md row ${i + 1}: the first cell names a file in backticks`);
    rows.push({ file: file[1], lf: hex(c[lfCol]), crlf: hex(c[crlfCol]) });
  }
  assert.ok(rows.length > 0, 'the digest table has at least one row');
  return rows;
}

test('the digest table names both forms, and lists every vendored file that carries a patch, each once', () => {
  const rows = recorded();
  const files = rows.map((r) => r.file);
  assert.equal(new Set(files).size, files.length, `no file listed twice: ${files.join(', ')}`);
  const patched = ['build/three.tsl.js', 'build/three.webgpu.js', 'build/three.core.js']
    .filter((f) => fs.readFileSync(path.join(DIR, f), 'latin1').includes('T-180 patch'));
  assert.deepEqual(files.slice().sort(), patched.sort(), 'the table lists exactly the files that carry a T-180 patch');
});

test('each patched file\'s git blob (LF) bytes hash to the recorded LF digest, whichever form the checkout wrote', () => {
  for (const r of recorded()) {
    const disk = fs.readFileSync(path.join(DIR, r.file));
    assert.equal(sha(blobBytes(disk)), r.lf, `${r.file}: the git blob's sha256`);
  }
});

test('each patched file\'s CRLF form hashes to the recorded CRLF digest, and the bytes on disk are one of the two recorded forms', () => {
  for (const r of recorded()) {
    const disk = fs.readFileSync(path.join(DIR, r.file));
    const lf = blobBytes(disk);
    assert.equal(lf.includes(CR), false, `${r.file}: the blob holds no CR, so its CRLF form is exact`);
    assert.equal(sha(crlfBytes(lf)), r.crlf, `${r.file}: the CRLF checkout's sha256`);
    assert.ok([r.lf, r.crlf].includes(sha(disk)), `${r.file}: the bytes on disk (sha256 ${sha(disk)}) are neither recorded form`);
  }
});

test('a file in neither form is refused: a lone CR, or one changed byte, matches no recorded digest', () => {
  assert.throws(() => blobBytes(Buffer.from('a\rb\n')), /lone CR/);
  assert.deepEqual(blobBytes(Buffer.from('a\r\nb\n')), Buffer.from('a\nb\n'));
  assert.deepEqual(blobBytes(Buffer.alloc(0)), Buffer.alloc(0));
  const r = recorded().find((x) => x.file === 'build/three.webgpu.js');
  const lf = Buffer.from(blobBytes(fs.readFileSync(path.join(DIR, r.file))));
  lf[lf.length >> 1] ^= 1;
  assert.notEqual(sha(lf), r.lf, 'one flipped byte no longer hashes to the LF digest');
  assert.notEqual(sha(crlfBytes(lf)), r.crlf, 'nor its CRLF form to the CRLF digest');
});
