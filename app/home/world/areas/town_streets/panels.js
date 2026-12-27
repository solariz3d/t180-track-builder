// app/home/world/areas/town_streets/panels.js: WHERE EVERY KIND OF WALL, ROOF AND BOARD LIES ON THE HOUSES' SHEET (assets/town_homes/homes_c.dds, _n.dds). Read by tools/blender/town_homes/ too, which bakes them there:
// the list below is plain JSON for its sake.
//   PANELS   { name: [x, y, w, h, W, H, up] }   the pixels of its rectangle from the sheet's left top corner; the metres it shows; up: 1 where it may be stacked on itself (rows of boards or shingles), else 0. Sideways each
//            is laid mirrored beside itself, and all have a joint or an even stretch at both ends
//   place(name, u, v) -> [u, v] on the sheet of a place in metres on that panel
export const SIDE = 2048;
export const PANELS = {
  "laps": [0, 0, 768, 512, 4.2667, 2.8444, 1], "raw": [768, 0, 768, 512, 4.2667, 2.8444, 1], "shingle": [1536, 0, 512, 512, 4, 4, 1],
  "ashlar": [0, 512, 768, 512, 4.2667, 2.8444, 1], "rubble": [768, 512, 768, 512, 4.2667, 2.8444, 0], "tin": [1536, 512, 512, 512, 4, 4, 1],
  "stucco": [0, 1024, 768, 512, 4.2667, 2.8444, 0], "batten": [768, 1024, 768, 512, 4.2667, 2.8444, 0],
  "yardstone": [1536, 1024, 512, 128, 3.2, 0.8, 0], "yardconcrete": [1536, 1152, 512, 128, 3.2, 0.8, 0], "ties": [1536, 1280, 512, 128, 3.2, 0.8, 1],
  "fair": [1536, 1408, 512, 32, 3.2, 0.2, 0], "worn": [1536, 1440, 512, 32, 3.2, 0.2, 0], "grey": [1536, 1472, 512, 32, 3.2, 0.2, 0], "beam": [1536, 1504, 512, 32, 3.2, 0.2, 0],
  "door": [0, 1536, 192, 384, 1, 2, 0], "plank": [192, 1536, 192, 384, 1, 2, 0], "floor": [384, 1536, 384, 256, 2.4, 1.6, 1], "bead": [768, 1536, 384, 256, 2.4, 1.6, 1],
  "scales": [384, 1792, 768, 256, 4.2667, 1.4222, 1], "brick": [1152, 1536, 256, 512, 1, 2, 1], "concrete": [1408, 1536, 256, 256, 1.6, 1.6, 0], "skirt": [1664, 1536, 384, 128, 2.4, 0.8, 0]
};
// a hair inside its rectangle, or the next one's colour shows along the edge from far off
const IN = 1.5;
export function place(name, u, v) { const [x, y, w, h, W, H] = PANELS[name]; return [(x + IN + (w - 2 * IN) * Math.min(1, Math.max(0, u / W))) / SIDE, 1 - (y + IN + (h - 2 * IN) * (1 - Math.min(1, Math.max(0, v / H)))) / SIDE]; }
