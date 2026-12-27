// app/home/world/areas/town_streets/frontpanels.js: WHERE EVERY KIND OF WALL, BOARD, SLAB AND SHELF LIES ON THE MAIN STREET'S SHEET (assets/town_fronts/fronts_c.dds, _n.dds). Read by tools/blender/town_fronts/ too, which
// bakes them there: the list below is plain JSON for its sake.
//   FRONTS   { name: [x, y, w, h, W, H, up] }   as panels.js PANELS: the pixels of its rectangle from the sheet's left top corner; the metres it shows; up: 1 where it may be stacked on itself
export const FRONTS = {
  "brick": [0, 0, 768, 768, 4.2667, 4.2667, 1], "walk": [0, 768, 768, 540, 4.2667, 3, 0], "rock": [0, 1308, 768, 512, 4.2667, 2.8444, 1], "kerb": [0, 1820, 768, 64, 4.2667, 0.3556, 0], "cornice": [0, 1884, 768, 128, 4.2667, 0.7111, 0], "sign": [0, 2014, 768, 32, 4.2667, 0.1778, 0],
  "painted": [768, 0, 768, 512, 4.2667, 2.8444, 1], "stall": [768, 512, 768, 128, 4.2667, 0.7111, 0],
  "bottles": [768, 640, 384, 256, 2.4, 1.6, 0], "tins": [1152, 640, 384, 256, 2.4, 1.6, 0], "shoes": [768, 896, 384, 256, 2.4, 1.6, 0], "hats": [1152, 896, 384, 256, 2.4, 1.6, 0], "tools": [768, 1152, 384, 256, 2.4, 1.6, 0], "music": [1152, 1152, 384, 256, 2.4, 1.6, 0],
  "cups": [768, 1408, 384, 256, 2.4, 1.6, 0], "papers": [1152, 1408, 384, 256, 2.4, 1.6, 0], "clothes": [768, 1664, 384, 256, 2.4, 1.6, 0], "jars": [1152, 1664, 384, 256, 2.4, 1.6, 0], "bills": [768, 1920, 512, 128, 2.4, 0.6, 0], "goods": [1280, 1920, 256, 128, 1.6, 0.8, 0],
  "paper": [1536, 0, 256, 256, 1.6, 1.6, 1], "ceiling": [1792, 0, 256, 256, 1.6, 1.6, 1], "shopdoor": [1536, 256, 192, 448, 0.98, 2.2867, 0], "olddoor": [1728, 256, 192, 448, 0.98, 2.2867, 0], "curtain": [1920, 256, 128, 448, 0.8, 2.8, 0],
  "canvas": [1536, 704, 512, 256, 2.8444, 1.4222, 0], "soldier": [1536, 960, 512, 96, 2.8444, 0.5333, 0], "tiles": [1536, 1056, 256, 256, 1.6, 1.6, 1], "boards": [1792, 1056, 256, 256, 1.6, 1.6, 1],
  "varnish": [1536, 1312, 512, 32, 3.2, 0.2, 0], "trim": [1536, 1344, 512, 32, 3.2, 0.2, 0], "iron": [1536, 1376, 512, 32, 3.2, 0.2, 0], "sill": [1536, 1408, 512, 64, 2.8444, 0.3556, 0], "signboard": [1536, 1472, 512, 128, 2.8444, 0.7111, 0],
  "gravel": [1536, 1600, 256, 256, 3.2, 3.2, 1], "redstone": [1792, 1600, 256, 256, 1.4222, 1.4222, 1], "smooth": [1536, 1856, 512, 192, 2.8444, 1.0667, 0]
};
