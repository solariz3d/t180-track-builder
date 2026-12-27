// table.js: THE HUB'S AIR AS NUMBERS FOR THE GAME: the sky, the sun's and the moon's light, the haze and the low dust, for every height of the sun. All of it is asked of the hub's own files
// (outside/sky.js, outside/desert.js, outside/dust.js, hub/sun.js, themes/daylight.js); none is written here by hand.
//
//   airOf({ skyAt, STARS, MOON })  -> { from, step, rows, fields }   rows: one a STEP of a degree, each the FIELDS in a line, flat. skyAt is straight between its set times and those lie on whole
//                                     steps, so a straight line between two rows is skyAt itself
//   at(air, el)                    -> { zen, hor, ... } read back from the rows, as the game's script reads them (weather.lua does the same sum)
//   numbersIn(text, name)          a constant of a file that only a page can open (it takes three.js in): `NAME = 1.5`, or a field of an object literal, `name: [1, 2]`. Throws where it is not there once
//   luaOf(value)                   a number, a string, a list or an object as Lua writes it
'use strict';
const STEP = 0.5, LOW = -15, HIGH = 20;   // deg: skyAt holds still under the first and over the last
const FIELDS = { zen: 3, hor: 3, horSun: 3, glow: 3, disc: 1, fogK: 1, oSun: 1, oAmb: 3, cLit: 3, cShade: 3, night: 1, sunCol: 3 };
const WIDE = Object.values(FIELDS).reduce((a, b) => a + b, 0);

function airOf({ skyAt }) {
  const rows = [];
  for (let k = 0; k <= (HIGH - LOW) / STEP; k++) { const s = skyAt(LOW + k * STEP), row = [];
    for (const [f, n] of Object.entries(FIELDS)) { const v = [].concat(s[f]); if (v.length !== n || !v.every(Number.isFinite)) throw new Error(`air: the hub's sky has no ${f} at ${s.el} degrees`); row.push(...v); }
    rows.push(row); }
  return { from: LOW, step: STEP, rows, fields: FIELDS };
}
function at(air, el) {
  if (!Number.isFinite(el)) throw new Error(`air: ${el} is not a height of the sun`);
  const u = Math.min(air.rows.length - 1, Math.max(0, (el - air.from) / air.step)), i = Math.min(air.rows.length - 2, Math.floor(u)), t = u - i, out = {}; let o = 0;
  for (const [f, n] of Object.entries(air.fields)) { const v = Array.from({ length: n }, (_, k) => air.rows[i][o + k] * (1 - t) + air.rows[i + 1][o + k] * t); out[f] = n === 1 ? v[0] : v; o += n; }
  return out;
}

const NUM = '-?\\d+(?:\\.\\d+)?(?:e-?\\d+)?';
function numbersIn(text, name) {
  const found = [...text.matchAll(new RegExp(`\\b${name}\\s*[=:]\\s*(${NUM}|\\[\\s*${NUM}(?:\\s*,\\s*${NUM})*\\s*\\])(?=\\s*[,;}\\n])`, 'g'))].map((m) => m[1]);
  if (found.length !== 1) throw new Error(`air: ${name} is said ${found.length} times, not once`);
  return JSON.parse(found[0]);
}

function luaOf(v) {
  if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error(`air: ${v} cannot be written`); return String(v); }
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'string') return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '\\n')}'`;
  if (Array.isArray(v)) return `{${v.map(luaOf).join(', ')}}`;
  if (v && typeof v === 'object') return `{ ${Object.entries(v).map(([k, q]) => { if (!/^[A-Za-z_]\w*$/.test(k)) throw new Error(`air: ${k} is no name in Lua`); return `${k} = ${luaOf(q)}`; }).join(', ')} }`;
  throw new Error(`air: a ${typeof v} cannot be written`);
}
module.exports = { airOf, at, numbersIn, luaOf, FIELDS, WIDE, STEP, LOW, HIGH };
