// app/home/world/outside/widths.js: HOW WIDE THE ROADS OF THE OPEN COUNTRY ARE. Pure. Every row of network.js that is such a road says roadWide(w), w the width its rank was drawn at first; MORE is
// the one number that makes all of them wider or narrower. After a change: node tools/hub-land.cjs (the land is cut to them), then the rim bridges' models, whose kerbs stand at the tar's edge
// (tools/blender/rim_bridges/).
//   Not through here: a town's streets, whose houses stand at their edge; dirt; a road of 11 m and more; and a way that is part of a place and runs on in its tar (the race circuit's three
//   gates, the drift track's way in, the hidden canyon's fork and loops).
export const MORE = 0.76;   // m, half of it on each side
export const roadWide = (w) => w + MORE;
