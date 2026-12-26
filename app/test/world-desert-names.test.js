'use strict';
// app/home/world/outside/desert.js is one long function round the shaders it writes: a name of its own that is also one of three's shader functions hides that function from every shader in it, and the page only says so
// as it writes one, with the thing drawn black.
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const text = fs.readFileSync(path.join(__dirname, '../home/world/outside/desert.js'), 'utf8');
const taken = [...text.matchAll(/const \{([^}]+)\} = TSL;/g)].flatMap((m) => m[1].split(',').map((s) => s.trim().split(':').pop().trim())).filter(Boolean);
test('nothing the desert keeps for itself hides one of the shader functions it writes with', () => {
  assert.ok(taken.includes('step') && taken.length > 10, 'the list of shader functions was not found');
  // the names a const or let at the function's own level gives, each after the line's start or a comma outside brackets
  const own = []; for (const line of text.split(/\r?\n/)) { const m = /^  (?:const|let) (.*)$/.exec(line); if (!m || /= TSL;/.test(line)) continue; let deep = 0, name = '', at = true;
    for (const c of m[1]) { if ('([{'.includes(c)) { deep++; at = false; } else if (')]}'.includes(c)) deep--; else if (deep === 0 && c === ',') { name = ''; at = true; } else if (deep === 0 && c === ';') break; else if (at && /[\w$]/.test(c)) name += c; else if (at && name) { own.push(name); at = false; } } }
  assert.ok(own.length > 60, `only ${own.length} names read`); assert.deepEqual(own.filter((n) => taken.includes(n)), []); });
