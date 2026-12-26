// world-again.test.js: node --test app/test/world-again.test.js
// A FILE ASKED FOR AGAIN WHERE THE ASKING FAILED (app/home/world/again.js), and no other time.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), url = require('url');
const load = () => import(url.pathToFileURL(path.join(__dirname, '../home/world/again.js')).href);
const quietly = async (f) => { const was = console.warn; console.warn = () => {}; try { return await f(); } finally { console.warn = was; } };
test('a read that got no answer is asked for again', async () => { const { askFor } = await load(); let n = 0; const naps = []; const r = await quietly(() => askFor('x/a.bin', { ask: async () => { if (++n < 3) throw new TypeError('Failed to fetch'); return 'it'; }, nap: async (ms) => { naps.push(ms); } })); assert.equal(r, 'it'); assert.deepEqual(naps, [250, 500]); });
test('one that never gets an answer fails with its own reason', async () => { const { askFor } = await load(); let n = 0; await quietly(() => assert.rejects(askFor('x', { ask: async () => { n++; throw new TypeError('Failed to fetch'); }, nap: async () => {} }), /Failed to fetch/)); assert.equal(n, 3); });
test('an answer is handed on as it is, a missing file too', async () => { const { askFor } = await load(); let n = 0; const r = await askFor('x', { ask: async () => { n++; return { ok: false, status: 404 }; } }); assert.equal(r.status, 404); assert.equal(n, 1); });
