// sections.js: A COLOUR OR A FINISH ON SINGLE PIECES OF A CAR, in the skin's ext_config.ini. Where several parts of a car share one picture, or one material, the picture
// (index.js) and the material (finish.js) cannot tell them apart; a section that names the pieces can. All of ours stand in one block between two lines of comment, at the
// end of the file: what stands outside it is somebody else's and is never touched, and only what stands inside it is read back.
//
//   sectionsFor(looks)          looks: [{ pieces: [mesh name], slot, colour, picture, finish, white }] -> the block's text, '' for none
//                               slot: the picture's place in the material, txDiffuse or txDetail; colour '#rrggbb' or null; picture: a file beside the ini, or null; finish: a kind of KINDS, or null
//                               white: the pieces' material has no txMaps of its own, so the finish brings one (mapsFor)
//   linesFor(looks)             the same as lines, without the block round them
//   readSections(text)          -> that list again, of our block alone. Anything else, a file of another maker's or none at all: []
//   withSections(text, { put, off, had })   had: looks another file held, which come along. The file with the looks `put` in it; a piece named in `put` or in `off` leaves what our block held of it before
//   outside(text)               the file without our block, letter for letter
//   writable(name)              a piece's name can stand in the file and means that piece alone
//   KINDS                       our word for a finish -> the patch's template (extension/config/cars/common/materials_carpaint.ini, "Material_CarPaint_…")
//
// The hub's page takes this file as a plain script (self.T180SkinSections), so it asks for no other.
(function () {
'use strict';

const KINDS = { gloss: 'Solid', metallic: 'Metallic', metal: 'Metal', pearl: 'Pearl', matte: 'Matte', chrome: 'Chrome', chameleon: 'Chameleon', rainbow: 'Rainbow', old: 'Old' };
const PAINTS = 'common/materials_carpaint.ini', INCLUDE = `[INCLUDE: ${PAINTS}]`, hasInclude = (text) => new RegExp(`^\\s*\\[\\s*INCLUDE\\s*:[^\\]]*${PAINTS.replace('.', '\\.')}`, 'im').test(text);

// THE PATCH'S PAINTS MIRROR NOTHING on a material that has no txMaps: its picture says where a car shines, and none is black. Seen in the game with chrome: with a white one it mirrors.
// Matte is the one that a white one spoils: its wide shine then turns a black part white in the sun, so it gets a black one (seen at noon beside 0.1 and 0.3: with those a black part is slate and grey; a light one is the same with all three).
const WHITE = ['RESOURCE_1 = txMaps', 'RESOURCE_COLOR_1 = 1, 1, 1'], DARK = ['RESOURCE_1 = txMaps', 'RESOURCE_COLOR_1 = 0, 0, 0'], mapsFor = (finish) => (finish === 'matte' ? DARK : WHITE);

const FROM = '; T-180 pieces: from here', TO = '; T-180 pieces: to here';
const KIND = new Map(Object.entries(KINDS).map(([kind, word]) => [word.toLowerCase(), kind]));
// what ends an item, a list or a line, starts a comment, or is a wildcard, a question or a quote to the patch: such a name is never written, for it could mean other pieces too
const ODD = /[,;:="'`$?*!&|^(){}[\]<>\\/#%\u0000-\u001f\u007f]/;
const PICTURE = /^[\w-]+\.(dds|png)$/i, SLOTS = ['txDiffuse', 'txDetail'];

const writable = (name) => typeof name === 'string' && !!name && name === name.trim() && !ODD.test(name);
function item(name) { if (!writable(name)) throw new Error(`the piece ${JSON.stringify(name)} cannot be named in a skin's file`); return name; }

/** A colour as the file has it, 0 to 1, close enough that the same colour is read back. */
const numbers = (c) => { if (!/^#[0-9a-f]{6}$/i.test(c)) throw new Error(`${JSON.stringify(c)} is no colour`); return [1, 3, 5].map((i) => +(parseInt(c.slice(i, i + 2), 16) / 255).toFixed(4)).join(', '); };
function colourOf(value) { const n = value.split(',').map((v) => (v.trim() ? Number(v) : NaN)); return n.length >= 3 && n.slice(0, 3).every((v) => v >= 0 && v <= 1) ? '#' + n.slice(0, 3).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('') : null; }

function linesFor(looks) {
  const out = [];
  for (const { pieces, slot = 'txDiffuse', colour = null, picture = null, finish = null, white = false } of looks) {
    if (!Array.isArray(pieces) || !pieces.length) throw new Error('a section of a skin needs its pieces');
    if (!colour && !picture && !finish) continue;
    if (!SLOTS.includes(slot)) throw new Error(`a skin's picture has no place ${JSON.stringify(slot)}`);
    if (finish && !Object.hasOwn(KINDS, finish)) throw new Error(`${JSON.stringify(finish)} is no finish: ${Object.keys(KINDS).join(', ')}`);
    if (picture && !PICTURE.test(picture)) throw new Error(`${JSON.stringify(picture)} is not a picture beside the skin's file`);
    // (the patch's paints go by material when none is named for them: an empty one keeps this to its pieces)
    out.push(...(finish ? [`[Material_CarPaint_${KINDS[finish]}]`, 'CarPaintMaterial ='] : ['[SHADER_REPLACEMENT_...]']), `MESHES = ${pieces.map(item).join(', ')}`);
    if (picture) out.push(`RESOURCE_0 = ${slot}`, `RESOURCE_FILE_0 = ${picture}`); else if (colour) out.push(`RESOURCE_0 = ${slot}`, `RESOURCE_COLOR_0 = ${numbers(colour)}`);
    if (finish && white) out.push(...mapsFor(finish));
    out.push('');
  }
  return out;
}
const sectionsFor = (looks) => { const out = linesFor(looks); return out.length ? [FROM, ...out, TO, ''].join('\n') : ''; };

/** The lines of a file, and which of them are ours: [from, to), or null. A block whose end is gone is ours to the next block's start or the file's end. */
function split(text) {
  const lines = String(text || '').split('\n'), plain = lines.map((l) => l.replace(/^\uFEFF/, '').trim()), ours = [];
  for (let i = 0; i < lines.length; i++) { if (plain[i] !== FROM) continue; let j = i + 1; while (j < lines.length && plain[j] !== TO && plain[j] !== FROM) j++; const end = j < lines.length && plain[j] === TO ? j + 1 : j; ours.push([i, end]); i = end - 1; }
  return { lines, ours };
}
function outside(text) {
  const { lines, ours } = split(text); if (!ours.length) return String(text || '');
  return lines.filter((_, i) => !ours.some(([a, b]) => i >= a && i < b)).join('\n');
}

function readSections(text) {
  const { lines, ours } = split(text), out = []; let now = null;
  const done = () => { if (now && now.pieces.length && (now.colour || now.picture || now.finish)) out.push(now); now = null; };
  for (const [a, b] of ours) {
    for (const raw of lines.slice(a, b)) {
      const line = raw.replace(/;.*$/, '').trim(), section = line.match(/^\[\s*(.*?)\s*\]$/);
      if (section) { done(); const m = section[1].match(/^Material_CarPaint_(\w+)$/i); if (m || /^SHADER_REPLACEMENT_/i.test(section[1])) now = { pieces: [], slot: 'txDiffuse', colour: null, picture: null, finish: m ? KIND.get(m[1].toLowerCase()) || null : null, white: false }; continue; }
      const m = now && line.match(/^(\w+)\s*=\s*(.*)$/); if (!m) continue; const key = m[1].toUpperCase();
      if (key === 'MESHES') now.pieces = m[2].split(',').map((s) => s.trim()).filter(Boolean);
      else if (key === 'RESOURCE_0') now.slot = SLOTS.find((s) => s.toLowerCase() === m[2].toLowerCase()) || now.slot;
      else if (key === 'RESOURCE_COLOR_0') now.colour = colourOf(m[2]);
      else if (key === 'RESOURCE_1') now.white = !!now.finish && m[2].toLowerCase() === 'txmaps';
      else if (key === 'RESOURCE_FILE_0') now.picture = PICTURE.test(m[2]) ? m[2] : null;
    }
    done();
  }
  return out;
}

function withSections(text, { put = [], off = [], had = [] } = {}) {
  const gone = new Set([...off, ...put.flatMap((l) => l.pieces)].map((n) => n.toLowerCase())), rest = outside(text);
  const kept = [...had, ...readSections(text)].map((l) => ({ ...l, pieces: l.pieces.filter((n) => !gone.has(n.toLowerCase())) })).filter((l) => l.pieces.length), looks = [...kept, ...put], ours = sectionsFor(looks);
  if (!ours) return rest;
  const head = looks.some((l) => l.finish) && !hasInclude(rest) ? `${INCLUDE}\n` : '';   // the patch's own paints, once in the file
  return `${rest}${rest && !rest.endsWith('\n') ? '\n' : ''}${ours.replace(`${FROM}\n`, `${FROM}\n${head}`)}`;
}

const api = { sectionsFor, linesFor, mapsFor, readSections, withSections, outside, writable, KINDS, INCLUDE, hasInclude, WHITE };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof self !== 'undefined') self.T180SkinSections = api;
})();
