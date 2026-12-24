'use strict';
// tools/land/westrim.cjs: THE WEST CLIMB'S ROCK, for tools/hub-land.cjs. Two things, in this order.
// The fall of rock that the road climbs (outside/westrim_line.js, rockfallAt): broken stone heaped against the walls of the canyon's end, wherever it stands
// higher than the ground did. The cliffs beside and above it are not touched: the higher of the two is the land. It is rough, with lumps as big as a car's
// length and a few blocks as big as a house, and ground that the first asking has already raised is left as the rain then made it.
// Then the road in it, by the kit for a stack of legs (tools/land/stack.cjs) with this slope's own numbers: loose rock does not stand as a face, so a cut is a
// few metres high and no more; and where the road rides out to a hairpin the rock under it is built up steep, BACK up to 1, as a wall of laid stone would be.
//
//   westrim(kit) -> { wallRoad, onWall }   as stack.cjs gives them; kit is what hub-land.cjs hands that one
const BACK = 2, FACE = [3, 3], KEEP = 3;   // up to 1 across; m; m under the fall's own height that ground may stand and still be left alone
const OVER = [1.5, 14, 9];   // over a cut the loose rock lies back at 1.5 up to 1 for 14 m; past that only what stands steeper than 9 up to 1 is touched, so the canyon's own cliffs stay
// fall: the name under which outside/network.js gives the fall's height, for another road on another fall (tools/land/eastrim.cjs)
module.exports = function westrim(kit, fall = 'rockfallAt') {
  const { NET, noise } = kit, rock = require('./stack.cjs')({ ...kit, CLIMB: BACK, SITE: { up: [1, 0], face: FACE, over: OVER } });
  const fallen = (x, z, h) => { const t = NET[fall](x, z); if (h >= t - KEEP) return h;
    return t + 1.5 * noise(x / 11, z / 11 + 7) + 0.8 * noise(x / 4.5 + 3, z / 4.5) + 6 * Math.max(0, noise(x / 23 + 4, z / 23) - 0.5); };
  return { wallRoad: rock.wallRoad, onWall: (lim, x, z, h) => rock.onWall(lim, x, z, fallen(x, z, h)) };
};
