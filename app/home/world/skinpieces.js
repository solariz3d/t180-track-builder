// app/home/world/skinpieces.js: THE PIECES OF A CAR THAT A SKIN COLOURS BY THEMSELVES, worn by the hub's cars. A skin made in Paint may name single pieces in its ext_config.ini
// (src/paint/skin/sections.js reads them): a steering wheel in a colour of its own though it shares its material with the wheels. The hub draws a car merged by material, so only a car in
// such a skin is cut further (carcut.js), into one mesh more for each material and look its skin asks for. A car in any other skin is the car it always was, to the draw.
//
//   piecesOf(sections, { groups, materials, picture, flat }) -> { key, wordOf, by } or null     for a skin's set ({ materials, textures, pieces })
//       sections   readSections' answer: [{ pieces: [names], colour, picture, finish }]. A piece in two of them has the later one's say over the earlier's
//       groups     the car's meshes as they are merged ([{ mat, names }]): a name no car mesh has is passed over      materials   the set's own, one a material of the car
//       picture(file), flat(colour)   the textures; picture gives null for one that could not be read, and the piece keeps its maker's
//   materialOf(mesh, set)            what this mesh of a car wears in that set      allOf(set)   every material of a set, for whoever sends, readies or frees them
//   stoodIn(placed, set, fresh)      -> the car as that set needs it cut: the one that stands, or fresh() cut anew. ANOTHER GROUP AND NOT THE SAME ONE CUT AGAIN: its rocking, its light copy and
//                                    its turbine know a car by its group and keep that group's meshes, as when a car changes its version
//   freed(group)                     a group that stands no more: its cuts let go of, never the points they were lent
import { cutCar, freeCut } from './carcut.js';
import { FINISH } from './skinfinish.js';

export function piecesOf(sections, { groups, materials, picture, flat }) {
  const says = new Map();
  for (const s of sections || []) for (const name of s.pieces) { const own = { ...says.get(name) }; for (const k of ['colour', 'picture', 'finish']) if (s[k]) own[k] = s[k]; if (s.colour && !s.picture) delete own.picture; says.set(name, own); }
  const wordOf = new Map(), by = new Map();
  for (const { mat, names } of groups) for (const name of names) {
    const own = says.get(name), m = materials[mat]; if (!own || !m) continue;
    const word = JSON.stringify([own.colour || '', own.picture || '', own.finish || '']); if (word === '["","",""]') continue;
    wordOf.set(name, word); const at = `${mat}|${word}`; if (by.has(at)) continue;
    const c = m.clone(), map = own.picture ? picture(own.picture) : own.colour ? flat(own.colour) : null; if (map) c.map = map;
    if (own.finish && FINISH[own.finish]) Object.assign(c, FINISH[own.finish]);
    by.set(at, c);
  }
  return by.size ? { key: JSON.stringify([...wordOf].sort((a, b) => (a[0] < b[0] ? -1 : 1))), wordOf, by } : null;
}

const words = new WeakMap(), keys = new WeakMap();   // a mesh of a cut car -> its word; a car's group -> how it is cut
export const materialOf = (mesh, set) => { const w = words.get(mesh); return (w && set.pieces && set.pieces.by.get(`${mesh.userData.mat}|${w}`)) || set.materials[mesh.userData.mat]; };
export const allOf = (set) => (set.pieces ? [...set.materials, ...set.pieces.by.values()] : set.materials);

export function stoodIn(placed, set, fresh) {
  const key = set.pieces ? set.pieces.key : ''; if (placed && keys.get(placed) === key) return placed;
  const g = fresh(); keys.set(g, key); if (!set.pieces) return g;
  const c = cutCar(g, (name) => set.pieces.wordOf.get(name)); for (const { word, mesh } of c.cuts) if (word) words.set(mesh, word); c.put(); return g;
}
export function freed(group) { for (const m of group.children) if (m.isMesh) freeCut(m); }
