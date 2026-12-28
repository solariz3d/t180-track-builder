// wind.js: WHAT GROWS MOVES IN THE GAME'S WIND. The plain game has no wind. The Shaders Patch moves whatever a kn5 draws with one of two of the game's own shaders, ksTree and ksGrass, without being asked in the settings:
// at load it gives each point a share, 0 to 1, of the hanging-together bit of mesh it is in ("Wind for ..., islands" is its own word), and the shader pushes the point along the ground by the wind times that share.
//
//   wear(look, file, is, name, wood, moves) -> name   the material a leaf wears: `name`, one of index.js's two, or, where `moves`, its moving twin
//   settle(look, file, meshes)       -> meshes   the twins far off are changed back, and the picture the uncut ones need is made: ask when the file is all dressed
//   grows(is)                        -> whether a thing of that name is held at its foot and may move
//
// NOT WORN TODAY (MOVES): on a track whose settings have no [GRASS_FX] line ORIGINAL_GRASS_MATERIALS the patch HIDES every mesh that wears ksGrass, for it takes it for the old grass its own stands in for. Seen in the
// game: bushes written so were not drawn at all. So all that grows wears the still leaf. MOVES may be true again once an empty ORIGINAL_GRASS_MATERIALS= in the world's settings is seen to keep them.
//
// WHY ksGrass AND NOT ksTree, for palms too. The two differ by one number (acc-shaders, ksTree_vs.fx and ksGrass_vs.fx, on wind.fx): of one and the same wind ksTree takes four times, ksGrass a tenth. How the share is worked
// out is not published. Ours are cards and blades that stand apart, each a bit of its own: were it other than from a bit's foot to its tip, ksTree would carry a frond a metre and more off its palm in a breeze of 18 km/h. With
// ksGrass the most a point can go is 5 cm there and 9 at 36 km/h, less than 30 in any wind, and all that stands near goes the same way at once, so nothing can come loose that an eye would see.
// WITHOUT THE PATCH, or in still air, it is the plain game's ksGrass: the same light on the same picture, standing.
// Wood stands: a trunk is a bit of its own and its top would leave the ground's place. What hangs stands too: its foot is its free end. FAR OFF all stands, STILL metres and on: there 5 cm is under a dot, so the change of
// copy does not show, and the patch has fewer points to go through as it loads.
'use strict';
const { encodeDds } = require('../../texture/dds.js'), PIC = require('./pictures.js');
const MOVES = false, STILL = 60, TWIN = { look_leaf: 'look_leaf_moves', look_leaf_cut: 'look_leaf_cut_moves', look_sprig: 'look_sprig_moves', look_green: 'look_green_moves' }, BACK = Object.fromEntries(Object.entries(TWIN).map(([a, b]) => [b, a]));
const GROWS = /^(plant|farm-leaf|farms:(far|crops)|solarfarm-(weeds|leaf)|cliffs:leaf_[ab]|stops-brush|hub-green-.+|.+:green)$/;   // (by name: what is only painted green is not here, nor the dam's beards)
const grows = (is) => GROWS.test(is);

const pictureOf = (file) => `${file}_leaves.dds`;
function wear(look, file, is, name, wood, moves = MOVES) {
  if (wood || !TWIN[name] || !grows(is)) return name;
  const still = look.materials().find((m) => m.name === name); if (!still) throw new Error(`wind: nothing wears ${name}`);
  if (!moves) return name;
  const cut = still.alphaTested, own = Object.fromEntries(still.props.map((p) => [p.name, p.value]));
  // gain 0: its second picture, a stain over the land, is not laid on. boh 0, or the leaf thins out. (as the game's own tracks have them, scale in the slot for two)
  return look.own.make(TWIN[name], 'ksGrass', 1, { ...own, scale: [0.05, 0.05], gain: 0, boh: 0 }, [['txDiffuse', cut ? still.samplers[0].texture : pictureOf(file)], ['txVariation', look.own.need(PIC.plainOf('look_white.dds', 255, 255, 255, 255))[0]]], { alphaTested: true });
}
function settle(look, file, meshes) {
  const out = meshes.map((m) => (BACK[m.material] && m.lodIn >= STILL ? { ...m, material: BACK[m.material] } : m));
  // the colours' picture has nothing in its fourth number, which ksGrass reads as holes: every plant would be gone. The same colours, whole
  if (look.materials().some((m) => m.name === TWIN.look_leaf)) { const pic = look.cells.picture(), rgba = pic.rgba.slice(); for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255; look.own.need({ name: pictureOf(file), data: Buffer.from(encodeDds({ ...pic, rgba })) }); }
  return out;
}
module.exports = { wear, settle, grows, STILL, TWIN };
