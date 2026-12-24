'use strict';
// tools/land/eastrim.cjs: THE EAST CLIMB'S ROCK, for tools/hub-land.cjs: the fall of rock against the mesa's west face north of the solar farm
// (outside/eastrim_line.js, eastfallAt) and the road in it. Loose rock is loose rock: it is heaped and cut as the west climb's is, by tools/land/westrim.cjs,
// which is told here which fall to ask for.
//
//   eastrim(kit) -> { wallRoad, onWall }   as westrim.cjs gives them
module.exports = function eastrim(kit) { return require('./westrim.cjs')(kit, 'eastfallAt'); };
