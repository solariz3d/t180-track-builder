// finish.js: HOW A SKIN'S PAINT SHINES, as the game's shader patch reads it: ext_config.ini in the skin's folder.
//
//   iniFor(finish, base, bare)   finish: { <material of the model>: <kind> }; base: the ext_config.ini of the skin this one was made from, or ''. The file's
//                          text, '' where there is nothing to say. A material that gets a kind here is taken out of the base's own lists of car paints and
//                          inside materials, so it is not dressed twice; everything else in the base stays letter for letter. A kind of null: the
//                          material had one in the base and has none now, so it is only taken out
//                          bare: the materials without a txMaps of their own; they get one with their finish, or they would shine nowhere (sections.js mapsFor)
//   KINDS                  our word for a kind -> the patch's template (extension/config/cars/common/materials_carpaint.ini, "Material_CarPaint_…")
//
// The paint's COLOUR is not here: it goes by the picture (a small flat one will do). A finish on some of a material's pieces only is sections.js's.
'use strict';

const { KINDS, INCLUDE, hasInclude, mapsFor } = require('./sections.js');
const OWNS = /^(\s*(?:CarPaintMaterial|Materials)\s*=)([^;]*)(.*)$/i;

/** A material's name as one item of a list in the file: what would end the item, the line or the list cannot be written. */
function item(name) {
  if (typeof name !== 'string' || !name.trim() || name !== name.trim() || /[,;="'$\[\]\\\u0000-\u001f]/.test(name)) throw new Error(`a finish cannot be written for the material ${JSON.stringify(name)}: its name does not go in a list`);
  return name;
}

/** The base's text without these materials in its lists; a section whose whole list goes, goes with it. */
function without(text, names) {
  const gone = new Set(names.map((n) => n.toLowerCase())), sections = [[]];
  for (const line of text.split('\n')) { if (/^\s*\[/.test(line)) sections.push([]); sections[sections.length - 1].push(line); }
  return sections.map((lines) => {
    let empty = false;
    const kept = lines.map((line) => {
      const end = line.endsWith('\r') ? '\r' : '', m = line.slice(0, line.length - end.length).match(OWNS); if (!m) return line;
      const all = m[2].split(',').map((s) => s.trim()).filter(Boolean), left = all.filter((s) => !gone.has(s.toLowerCase()));
      if (left.length === all.length) return line;
      if (!left.length) empty = true;
      return `${m[1]} ${left.join(', ')}${m[3] ? ' ' + m[3] : ''}${end}`;
    });
    return empty ? [] : kept;
  }).flat().join('\n');
}

function iniFor(finish = {}, base = '', bare = []) {
  const none = new Set(bare.map((n) => n.toLowerCase())), by = new Map(), off = [];
  for (const [name, kind] of Object.entries(finish || {})) {
    if (kind === null) { off.push(item(name)); continue; }
    if (!Object.hasOwn(KINDS, kind)) throw new Error(`${JSON.stringify(kind)} is no finish: ${Object.keys(KINDS).join(', ')}`);
    by.set(kind, [...(by.get(kind) || []), item(name)]);
  }
  if (!by.size) return off.length ? without(base, off) : base;
  const old = without(base.replace(/^\uFEFF/, ''), [...off, ...[...by.values()].flat()]).trimEnd(), out = old ? [old, ''] : [];
  if (!hasInclude(old)) out.push(INCLUDE);
  for (const [kind, names] of by) for (const white of [false, true]) { const list = names.filter((n) => none.has(n.toLowerCase()) === white); if (list.length) out.push(`[Material_CarPaint_${KINDS[kind]}]`, `CarPaintMaterial = ${list.join(', ')}`, ...(white ? mapsFor(kind) : []), ''); }
  return out.join('\n').trimEnd() + '\n';
}

module.exports = { iniFor, KINDS };
