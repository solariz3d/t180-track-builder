// formulas.js: WHICH LINES OF A HUB FILE DRAW BY A FORMULA, and a short mark of them. The game cannot run the hub's shaders, so each effect is made once more for it; crossings_rows.js says how, a row a
// file, and holds the mark the row was written against. A formula that changes changes the mark, and test/export_crossings.test.js is red until somebody has looked.
//
//   openFormulas(read)      -> { of }     read(file) -> its text, or null where there is no such file. Files are named from app/home/world, with '/'
//     of(file)              -> { lines: [text], mark } or null: a file with no formula of its own
//
// A line here is what stands between two of ; { } outside a string. Told as a formula: a call of three's shader language (TSL), by a name taken from it or by a method only its nodes have; a material
// made, or a node hung on one; a uniform given its value; a picture painted by code; a thing turned or moved in a place's tick, each frame. With them goes every plain number or list they name, from the same file or from the one it is imported from.
// Comments, spaces, and every other line (loading, placing, counting) are not in it, so work on those leaves the mark as it was.
// NOT SEEN: a picture file painted anew under the same name; a colour or a number a place hands to another file's formula.
'use strict';
const { createHash } = require('node:crypto'), { posix } = require('node:path');

const WORDS = /[\p{L}\p{N}_$]/u, BEFORE_REGEX = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'await', 'yield']);
// text -> [token]. A string, a template with all in it, and a pattern are one token each
function tokens(s) {
  const out = []; let i = 0;
  const quoted = (q) => { let j = i + 1; while (j < s.length && s[j] !== q) j += s[j] === '\\' ? 2 : 1; return j + 1; };
  const template = (from) => { let j = from + 1; while (j < s.length && s[j] !== '`') { if (s[j] === '\\') j += 2; else if (s[j] === '$' && s[j + 1] === '{') { let deep = 1; j += 2; while (j < s.length && deep) { if (s[j] === '`') { j = template(j); continue; } if (s[j] === '{') deep++; if (s[j] === '}') deep--; j++; } } else j++; } return j + 1; };
  const pattern = () => { let j = i + 1, set = false; while (j < s.length && (set || s[j] !== '/')) { if (s[j] === '\\') j++; else if (s[j] === '[') set = true; else if (s[j] === ']') set = false; else if (s[j] === '\n') return 0; j++; } j++; while (j < s.length && WORDS.test(s[j])) j++; return j; };
  while (i < s.length) {
    const c = s[i], last = out[out.length - 1]; let j = i + 1;
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && s[j] === '/') { const e = s.indexOf('\n', i); i = e < 0 ? s.length : e; continue; }
    if (c === '/' && s[j] === '*') { const e = s.indexOf('*/', j + 1); i = e < 0 ? s.length : e + 2; continue; }
    if (c === '"' || c === "'") j = quoted(c);
    else if (c === '`') j = template(i);
    else if (c === '/' && (!last || BEFORE_REGEX.has(last) || !(/[)\]}`'"]$/.test(last) || WORDS.test(last[last.length - 1])))) j = pattern() || j;
    else if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[j] || ''))) { while (j < s.length && (WORDS.test(s[j]) || s[j] === '.' || (/[+-]/.test(s[j]) && /e/i.test(s[j - 1]) && !/^0x/i.test(s.slice(i, j))))) j++; }
    else if (WORDS.test(c)) while (j < s.length && WORDS.test(s[j])) j++;
    else if (s.startsWith('...', i)) j = i + 3; else if (/^(=>|[=!]==?|[<>]=|&&|\|\||\?\?|\*\*|\+\+|--|\?\.|[-+*/%]=)/.test(s.slice(i, i + 3))) j = i + /^(=>|[=!]==?|[<>]=|&&|\|\||\?\?|\*\*|\+\+|--|\?\.|[-+*/%]=)/.exec(s.slice(i, i + 3))[0].length;
    out.push(s.slice(i, j)); i = j;
  }
  return out;
}

const isName = (t) => /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(t || '');
const METHODS = new Set(['mul', 'div', 'toVar', 'toVarying', 'addAssign', 'mulAssign', 'subAssign', 'assign', 'oneMinus', 'greaterThan', 'lessThan', 'greaterThanEqual', 'lessThanEqual', 'saturate', 'smoothstep', 'mix', 'fract', 'grad', 'select', 'discard', 'max', 'min', 'pow', 'abs']), SUMS = new Set(['add', 'sub', 'dot', 'cross', 'negate', 'clamp']);   // SUMS: a vector of the plain library has them too, so only on a number or on a name that holds a node
const PAINT = new Set(['fillRect', 'fillText', 'strokeText', 'fillStyle', 'strokeStyle', 'createLinearGradient', 'createRadialGradient', 'putImageData', 'lineTo', 'arc', 'bezierCurveTo', 'quadraticCurveTo']);
// the names a file has from TSL, whichever way it took them: import { a, b as c } from '…tsl.js', const { a, b: c } = TSL
function shaderNames(t) {
  const names = new Set(), whole = new Set(['TSL']);
  const inBraces = (open, close, rename) => { for (let k = open + 1; k < close; k++) if (isName(t[k]) && t[k] !== rename && t[k + 1] !== rename) names.add(t[k]); };
  for (let i = 0; i < t.length; i++) {
    if (t[i] === 'import') { let j = i + 1; while (j < t.length && j < i + 400 && t[j] !== 'from' && t[j] !== ';') j++; if (t[j] === 'from' && /three\.tsl\.js/.test(t[j + 1] || '')) { const o = t.indexOf('{', i), as = t.indexOf('*', i); if (o > 0 && o < j) inBraces(o, t.indexOf('}', o), 'as'); if (as > 0 && as < j) whole.add(t[as + 2]); } }
    if (t[i] === '}' && t[i + 1] === '=' && whole.has(t[i + 2]) && t[i + 3] !== '.') { let o = i; while (o > 0 && t[o] !== '{') o--; inBraces(o, i, ':'); }
  }
  return { names, whole };
}
// -> [[token]], each what stands between two of ; { }
function split(t) { const out = []; let one = []; t.forEach((k, i) => { if (k === ';' || k === '{' || k === '}') { if (one.length) out.push(one); one = []; } else { if (!one.length) one.at = i; one.push(k); } }); if (one.length) out.push(one); return out; }

// where a file moves its things each frame: the body of every tick, and of the file's own functions a tick calls -> (line) -> true | false
const TURNS = new Set(['rotation', 'quaternion', 'position', 'scale']), MOVES = new Set(['setMatrixAt', 'compose', 'rotateX', 'rotateY', 'rotateZ', 'translateX', 'translateY', 'translateZ']);
const moves = (l) => l.some((k, i) => l[i - 1] === '.' && (MOVES.has(k) && l[i + 1] === '(' || TURNS.has(k) && (l[i + 1] === '.' && (/^([-+*/]?=)$/.test(l[i + 3] || '') && /^[xyzw]$/.test(l[i + 2]) || l[i + 3] === '(' && /^(set|copy|add|multiply|premultiply|lerp|slerp)/.test(l[i + 2])))));
function eachFrame(t) {
  const past = (i) => { let deep = 0; for (; i < t.length; i++) { if (/^[([{]$/.test(t[i])) deep++; if (/^[)\]}]$/.test(t[i]) && !--deep) return i; } return t.length; };
  const bodies = (name) => t.flatMap((k, i) => { if (k !== name || t[i - 1] === '.' && t[i + 1] !== '=') return []; let j = i + 1; const named = t[j] === '=' || t[j] === ':'; if (named) j++; if (t[j] === 'async') j++; if (t[j] !== '(') return []; j = past(j) + 1; if (t[j] === '=>') j++; else if (named || t[j] !== '{') return [];
    if (t[j] === '{') return [[j, past(j)]]; let e = j, deep = 0; for (; e < t.length; e++) { if (/^[([{]$/.test(t[e])) deep++; if (/^[)\]}]$/.test(t[e]) && --deep < 0) break; if (!deep && /^[,;]$/.test(t[e])) break; } return [[j, e]]; });
  const own = bodies('tick'), all = [...own], had = new Set(['tick']);
  for (let n = 0; n < own.length; n++) for (let i = all[n][0]; i < all[n][1]; i++) if (isName(t[i]) && t[i + 1] === '(' && t[i - 1] !== '.' && !had.has(t[i])) { had.add(t[i]); all.push(...bodies(t[i])); }
  const within = (list, i) => list.some(([a, b]) => i >= a && i < b);
  return (l) => within(own, l.at) || within(all, l.at) && !l.includes('position') && !l.includes('place');   // what a tick calls may be what builds the place: there, setting a thing down is no movement
}

function isFormula(l, { names, whole }, uniforms, nodes) {
  if (l[0] === 'import' || l[0] === 'export' && l[1] === '*') return false;
  for (let i = 0; i < l.length; i++) {
    const k = l[i], prev = l[i - 1], next = l[i + 1];
    if (prev === '.' || prev === '?.') {
      if (next === '(' && (METHODS.has(k) && l[i - 2] !== 'Object' && l[i - 2] !== 'Math' || PAINT.has(k))) return true;
      if (SUMS.has(k) && next === '(' && (/^[0-9.]/.test(l[i + 2] || '') || nodes.has(l[i - 2]) && l[i - 3] !== '.')) return true;
      if (/Node$/.test(k) && next === '=') return true;
      if (PAINT.has(k) && next === '=') return true;
      if (k === 'value' && /^([-+*/]?=)$/.test(next || '') && uniforms.has(l[i - 2])) return true;
      if (k === 'value' && next === '.' && /^(set|copy|lerp)/.test(l[i + 2] || '') && uniforms.has(l[i - 2])) return true;
      if (k === 'data' && next === '[' && l.indexOf('=', i) > 0) return true;
    } else {
      if (names.has(k) && next === '(' || whole.has(k) && next === '.') return true;
      if (/Node$/.test(k) && next === ':') return true;
    }
    if (/Material$/.test(k) && next === '(' && (prev === 'new' || l[i - 3] === 'new')) return true;
  }
  return false;
}

// [[name, what it is given]] of a line: const a = …, b = …
function given(l) {
  const out = []; let deep = 0, one = null;
  if (!['const', 'let', '='].includes(l[0] === 'export' ? l[1] : l[0])) return out;   // '=': what follows a const { a, b }
  for (let i = 1; i < l.length; i++) { const c = l[i]; if (/^[([]$/.test(c)) deep++; if (/^[)\]]$/.test(c)) deep--; if (!deep && c === ',') { one = null; continue; } if (!deep && !one && isName(c) && l[i + 1] === '=') { one = [c, []]; out.push(one); i++; continue; } if (one) one[1].push(c); }
  return out;
}

// the plain values of a file by name: const NAME = numbers, words, lists, and sums of them and of other values in capitals. Not what is worked out from a thing's own place or by a call: that is where
// something stands, not how it looks
const PLAIN = new Set(['Math', 'true', 'false', 'null', 'Object']), settled = (v) => v.some((c) => /[\p{L}\p{N}]/u.test(c)) && v.every((c, i) => !isName(c) || PLAIN.has(c) || v[i - 1] === '.' || v[i + 1] === ':' || /^[A-Z][A-Z0-9_]*$/.test(c));
function plainValues(t) {
  const out = new Map();
  for (let i = 0; i < t.length; i++) {
    if (t[i] !== 'const') continue;
    for (let j = i + 1; ;) {
      let name = t[j], e = j + 1; if (name === '{' || name === '[') { for (let d = 1; e < t.length && d; e++) d += /^[([{]$/.test(t[e]) ? 1 : /^[)\]}]$/.test(t[e]) ? -1 : 0; name = null; } else if (!isName(name)) break;   // const { a, b } = TSL, PALE = …
      if (t[e] !== '=') break; const value = []; let deep = 0, k = e + 1, plain = !!name;
      for (; k < t.length; k++) { const c = t[k]; if (!deep && (c === ',' || c === ';')) break; if (/^[([{]$/.test(c)) deep++; if (/^[)\]}]$/.test(c) && --deep < 0) break; if (c === '=>' || c === 'new' || c === 'await' || c === 'function' || c === '(' && isName(t[k - 1]) && t[k - 2] !== '.' && !PLAIN.has(t[k - 1])) plain = false; if (c === '(' && t[k - 2] === '.' && t[k - 3] !== 'Math' && t[k - 3] !== 'Object') plain = false; value.push(c); }
      if (plain && settled(value) && !out.has(name)) out.set(name, value);
      if (t[k] !== ',') { i = k - 1; break; } j = k + 1; i = k;
    }
  }
  return out;
}
function imported(t, file) {
  const out = new Map();
  for (let i = 0; i < t.length; i++) if (t[i] === 'import' && t[i + 1] === '{') { const c = t.indexOf('}', i), from = String(t[c + 2] || '').slice(1, -1); if (t[c + 1] !== 'from' || !from.startsWith('.')) continue; const at = posix.normalize(posix.join(posix.dirname(file), from));
    for (let k = i + 2; k < c; k++) if (isName(t[k]) && t[k] !== 'as' && t[k - 1] !== 'as') out.set(t[k + 1] === 'as' ? t[k + 2] : t[k], { file: at, name: t[k] }); }
  return out;
}

function openFormulas(read) {
  const kept = new Map();
  const look = (file) => { if (!kept.has(file)) { const s = read(file); kept.set(file, s === null || s === undefined ? null : (() => { const t = tokens(s.replace(/\r\n/g, '\n')); return { t, plain: plainValues(t), from: imported(t, file) }; })()); } return kept.get(file); };
  function of(file) {
    const f = look(file); if (!f) throw new Error(`${file} is not there to be read`);
    const told = shaderNames(f.t), parts = split(f.t), uniforms = new Set();
    f.t.forEach((k, i) => { if (k === 'uniform' && f.t[i + 1] === '(') { const e = f.t[i - 1] === '.' ? i - 2 : i; if ((f.t[e - 1] === '=' || f.t[e - 1] === ':') && isName(f.t[e - 2])) uniforms.add(f.t[e - 2]); } });
    const nodes = new Set(); for (let had = -1; had !== nodes.size;) { had = nodes.size; for (const l of parts) for (const [name, v] of given(l)) if (!v.includes('new') && isFormula(v, told, uniforms, nodes)) nodes.add(name); }
    const live = eachFrame(f.t), mine = parts.filter((l) => isFormula(l, told, uniforms, nodes) || moves(l) && live(l)); if (!mine.length) return null;
    const lines = mine.map((l) => l.join(' ')), had = new Set();
    const values = (l, at) => l.forEach((k, i) => { if (!isName(k) || l[i - 1] === '.' || l[i - 1] === '?.') return; let where = at, name = k, src = look(at); const seen = new Set();
      while (src && !src.plain.has(name) && src.from.has(name) && !seen.has(`${where} ${name}`)) { seen.add(`${where} ${name}`); ({ file: where, name } = src.from.get(name)); src = look(where); }
      if (!src || !src.plain.has(name) || had.has(`${where} ${name}`)) return; had.add(`${where} ${name}`); const v = src.plain.get(name), text = `${name} = ${v.join(' ')}`; if (!lines.includes(text)) lines.push(text); values(v, where); });
    mine.forEach((l) => values(l, file));
    return { lines, mark: createHash('sha256').update(lines.join('\n')).digest('hex').slice(0, 12) };
  }
  return { of };
}
module.exports = { openFormulas, tokens };
