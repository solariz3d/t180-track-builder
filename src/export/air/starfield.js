// starfield.js: THE HUB'S STARS AS ONE PICTURE A SHADER CAN LOOK THEM UP IN, so that a point of the sky asks only the few stars about it.
//   fieldOf(stars, bytes)   stars: outside/stars.js; bytes: assets/sky/stars.bin -> { data, width, height, most, n }   a DDS of four floats a point
//     The sky's six sides (+x -x +y -y +z -z, each seen by its other two ways), SIDE cells a way and one more all round, where a side's neighbours are said once more: rows 0 to SIDE + 1, a cell
//     (the number of its first star, how many). Under them the stars, two points each: its way and how wide its dot is in pixels (at a height of 1440), then its light, r g b.
'use strict';
const SIDE = 96, WIDE = 6 * (SIDE + 2);
function fieldOf({ readStars, tintOf, lightOf }, bytes) {
  const S = readStars(new Uint8Array(bytes)), cells = Array.from({ length: WIDE * (SIDE + 2) }, () => []);
  for (let i = 0; i < S.n; i++) { const d = [0, 1, 2].map((k) => S.dir[3 * i + k]);
    for (let side = 0; side < 6; side++) { const k = side >> 1, m = side % 2 ? -d[k] : d[k]; if (m <= 0.1) continue; const [a, b] = [0, 1, 2].filter((q) => q !== k), x = Math.floor((d[a] / m * 0.5 + 0.5) * SIDE) + 1, y = Math.floor((d[b] / m * 0.5 + 0.5) * SIDE) + 1; if (x >= 0 && y >= 0 && x < SIDE + 2 && y < SIDE + 2) cells[y * WIDE + side * (SIDE + 2) + x].push(i); } }
  const all = cells.reduce((n, c) => n + c.length, 0), top = (SIDE + 2) * WIDE / 2, height = Math.ceil((top + all) * 2 / WIDE), px = new Float32Array(WIDE * height * 4); let next = top, most = 0;
  cells.forEach((c, k) => { px.set([next, c.length], 4 * k); most = Math.max(most, c.length);
    for (const i of c) { const { peak, wide } = lightOf(S.mag[i]); px.set([...S.dir.subarray(3 * i, 3 * i + 3), wide, ...tintOf(S.bv[i]).map((v) => v * peak), 0], 8 * next); next++; } });
  const head = Buffer.alloc(148); head.write('DDS ', 0, 'latin1'); for (const [at, v] of [[4, 124], [8, 0x100F], [12, height], [16, WIDE], [20, WIDE * 16], [28, 1], [76, 32], [80, 4], [108, 0x1000], [128, 2], [132, 3], [140, 1]]) head.writeUInt32LE(v, at); head.write('DX10', 84, 'latin1');
  return { data: Buffer.concat([head, Buffer.from(px.buffer)]), width: WIDE, height, most, n: S.n };
}
module.exports = { fieldOf, SIDE, WIDE };
