// cells.js: ONE MATERIAL FOR EVERY TINT. The game draws a scan's grain at the mesh's uv times one number, and the painted colour at the uv itself. So all the colours stand in one small
// picture, a cell each; a thing's uv lies in its colour's cell, and the metres along its faces are the little it moves about in there: times MULT they are whole repeats of the scan.
//
//   openCells()            -> { spot(colour) -> [u, v], picture() -> { width, height, rgba }, count }      colour: linear r g b. alpha 0: the scan is laid over it
//   layIn(piece, at, metres) -> { positions, normals, uvs, indices }     piece: uvs in metres; at: a spot; metres: of one repeat; null: no scan, every point in the cell's middle
// A cell holds ROOM repeats either side of its middle. Each triangle is moved by whole blocks of repeats to lie there, which does not show; one too wide for that has its scan drawn larger.
'use strict';
const SIDE = 32, DOTS = 8, MULT = 4096, ROOM = 44, BLOCK = 32, NEAR = 6;
const srgb = (v) => { const c = Math.min(1, Math.max(0, v)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); };

function openCells() {
  const ids = new Map(), lent = new Map(), size = SIDE * DOTS;   // lent: a colour that wears another's cell
  // the picture is full: the colour in it that is nearest, if it is no more than NEAR of 255 off in any of the three
  const nearest = (k) => { const c = k.split(',').map(Number); let best = null, least = Infinity; for (const [q, n] of ids) { const off = Math.max(...q.split(',').map((v, i) => Math.abs(v - c[i]))); if (off < least) { least = off; best = n; } } if (least > NEAR) throw new Error(`look: more than ${SIDE * SIDE} colours, and none within ${NEAR} of ${k}`); return best; };
  const spot = (colour) => { if (!Array.isArray(colour) || colour.length !== 3 || !colour.every(Number.isFinite)) throw new Error(`look: ${JSON.stringify(colour)} is not a colour`); const k = colour.map(srgb).join(); if (!ids.has(k) && !lent.has(k)) { if (ids.size < SIDE * SIDE) ids.set(k, ids.size); else lent.set(k, nearest(k)); } const n = ids.has(k) ? ids.get(k) : lent.get(k); return [(n % SIDE + 0.5) / SIDE, 1 - (Math.floor(n / SIDE) + 0.5) / SIDE]; };
  const picture = () => { const rgba = new Uint8Array(size * size * 4); for (const [k, n] of ids) { const c = k.split(',').map(Number), x0 = n % SIDE * DOTS, y0 = Math.floor(n / SIDE) * DOTS; for (let y = 0; y < DOTS; y++) for (let x = 0; x < DOTS; x++) rgba.set(c, 4 * ((y0 + y) * size + x0 + x)); } return { width: size, height: size, rgba }; };
  return { spot, picture, get count() { return ids.size; } };
}

function layIn({ positions: P, normals: N, uvs: U, indices: I }, at, metres) {
  if (metres === null) { const uvs = new Float32Array(U.length); for (let i = 0; i < uvs.length; i += 2) { uvs[i] = at[0]; uvs[i + 1] = at[1]; } return { positions: P, normals: N, uvs, indices: I }; }
  if (!(metres > 0)) throw new Error(`look: a scan of ${metres} m`);
  const p = [], n = [], u = [], ids = new Map(), indices = new Uint32Array(I.length);
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]], r = [0, 1].map((k) => v.map((q) => U[2 * q + k] / metres)), wide = Math.max(...r.map((a) => Math.max(...a) - Math.min(...a))), room = 2 * (ROOM - BLOCK / 2), less = wide > room ? Math.ceil(wide / room) : 1;
    const home = r.map((a) => BLOCK * Math.round((Math.min(...a) + Math.max(...a)) / 2 / less / BLOCK));
    v.forEach((q, k) => { const id = `${q},${home[0]},${home[1]},${less}`; let j = ids.get(id); if (j === undefined) { ids.set(id, j = p.length / 3); p.push(P[3 * q], P[3 * q + 1], P[3 * q + 2]); n.push(N[3 * q], N[3 * q + 1], N[3 * q + 2]); u.push(at[0] + (r[0][k] / less - home[0]) / MULT, at[1] + (r[1][k] / less - home[1]) / MULT); } indices[t + k] = j; }); }
  return { positions: new Float32Array(p), normals: new Float32Array(n), uvs: new Float32Array(u), indices };
}
module.exports = { openCells, layIn, SIDE, DOTS, MULT, ROOM };
