// same.js: whole pictures and files compared in a test, with a short answer when they differ.
//
// NEVER HAND A WHOLE PICTURE TO assert.equal OR assert.deepEqual. When it fails, node writes out both sides and works out the difference between them: a small picture
// with its tiles took 45 GB that way, and the machine with it. That holds for `equal` on the picture itself as much as for `deepEqual` on its bytes.
//
//   sameBytes(a, b, what)      byte for byte; says how many differ and which is the first
//   sameThing(a, b, what)      the very same object (or null)      otherThing(a, b, what)   not the same one
'use strict';
const assert = require('node:assert/strict');

function sameBytes(a, b, what = 'the bytes') {
  if (!a || !b || !Number.isInteger(a.length) || !Number.isInteger(b.length)) assert.fail(`${what}: no bytes to compare`);
  if (a.length !== b.length) assert.fail(`${what}: ${a.length} bytes, not ${b.length}`);
  let n = 0, at = -1; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { n++; if (at < 0) at = i; }
  if (n) assert.fail(`${what}: ${n} of ${a.length} bytes differ, the first at ${at}: ${a[at]}, not ${b[at]}`);
}
const sameThing = (a, b, what = 'the picture') => { if (a !== b) assert.fail(`${what}: not the same one`); };
const otherThing = (a, b, what = 'the picture') => { if (a === b) assert.fail(`${what}: still the same one`); };

module.exports = { sameBytes, sameThing, otherThing };
