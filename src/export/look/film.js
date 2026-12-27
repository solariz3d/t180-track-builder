// film.js: THE DRIVE-IN'S FILM, in the game: by day the weathered white board, after dusk a frame of the film on it, by its own light. The hub draws the film anew each frame (areas/cinema/index.js film); here its sums are
// worked out once for one moment, on a card a little before the board that only adds light.
//   IS      the hub's material        wear(look, piece) -> [the board, its light]        frame(size) -> { width, height, rgba }        isLight(name)
// NOT KEPT: the film does not run. A picture that slides is no film, and the game has no picture that changes.
'use strict';
const { encodeDds } = require('../../texture/dds.js'), { packDds } = require('../worldpictures.js'), { noise } = require('./fxpictures.js'), { srgb, glowOf, GLOW } = require('./rules.js');
const IS = /^cinema-film$/, NAME = 'look_film', BOARD = [0.64, 0.62, 0.57], LIGHT = [1, 0.94, 0.82], POWER = 1.9, WIDE = 1024, HIGH = 512, BEFORE = 0.12, T = 9;   // m: how far the card stands before the board; s: the moment
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, fract = (v) => v - Math.floor(v), chance = (n) => fract(Math.sin(n * 12.9898 + 4.1) * 43758.5453), step = (a, x) => (x >= a ? 1 : 0), { abs, sin, max, hypot } = Math;
// one dot of the film, 0 to 1: the hub's own lines, in its order
function dot(u, v) {
  const sky = 0.5, d = max(sky - v, 0.0008), far = 1 - d / sky, turn = sin(T * 0.21) * 0.16 + sin(T * 0.083) * 0.1, x = u - (0.5 + turn * far * far), half = d * 0.72 + 0.006, run = 0.11 / d + T * 2.1;
  const ridge = sky + noise(u * 0.65, 0.31, 4, 4, 3) * 0.09 + 0.075 + noise(u * 0.5, 0.84, 18, 18, 8) * 0.02, moon = hypot((u - 0.72) * 2.18, v - 0.83), up = mix(0.42, 0.13, ss(0.5, 1, v)) + ss(0.062, 0.054, moon) * 0.8 + ss(0.3, 0.05, moon) * 0.13, above = mix(0.05, up, ss(0, 0.006, v - ridge));
  const beam = ss(0.62, 0, abs(x) / (d * 1.6 + 0.05)) * ss(0.02, 0.2, d), sand = (0.13 + beam * 0.4) * (chance(Math.floor(run * 5) + Math.floor(x / half * 5) * 17 + 900) * 0.25 + 0.85), tar = 0.05 + beam * 0.13, edge = ss(0.045, 0.02, abs(abs(x) / half - 0.9)) * 0.55, dash = step(abs(x) / half, 0.035) * step(fract(run), 0.5) * 0.85;
  const road = v >= sky ? above : (abs(x) / half <= 1 ? tar + (edge + dash) * (beam * 0.8 + 0.25) : sand), at = 0.5 + turn * 0.624 + sin(T * 0.6) * 0.012, cx = (u - at) * 2.18, cy = v - 0.395, body = ss(1.03, 0.97, hypot(cx / 0.047, (cy - 0.012) / 0.036)), wheel = ss(1.05, 0.95, hypot((abs(cx) - 0.062) / 0.012, (cy + 0.008) / 0.026)), lamp = ss(0.0085, 0.004, hypot(abs(cx) - 0.026, cy - 0.014));
  const pic = mix(road, 0.025, max(body, wheel)) + lamp * 0.9; return pic * (pic * 0.75 + 0.25) * (ss(0.78, 0.3, hypot(u - 0.5, v - 0.5)) * 0.35 + 0.65);
}
function frame(W = WIDE, H = HIGH) { const rgba = new Uint8Array(4 * W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = Math.min(1, dot((x + 0.5) / W, 1 - (y + 0.5) / H)); rgba.set([...LIGHT.map((c) => srgb(k * c)), 255], 4 * (y * W + x)); } return { width: W, height: H, rgba }; }
let pic = null; const picture = () => { if (!pic) { const { bytes: b } = packDds(encodeDds(frame())); pic = { name: `${NAME}.dds`, data: Buffer.from(b.buffer, b.byteOffset, b.length) }; } return pic; };
function wear(look, p) {
  const { make, say, need } = look.own, board = look.wear('scan:painted', BOARD), much = +glowOf(POWER, GLOW.night).toFixed(3), name = make(`${NAME}_light`, 'ksPerPixel', 0, {}, [['txDiffuse', need(picture())[0]]], { alphaBlend: 1, depthMode: 1 });
  say(`${NAME}_light`, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${NAME}_light\nBLEND_MODE = ADD\nIS_TRANSPARENT = 1\nCAST_SHADOWS = 0\n\n[MATERIAL_ADJUSTMENT_...]\nMATERIALS = ${NAME}_light\nKEY_0 = ksEmissive\nVALUE_0 = ${much}, ${much}, ${much}\nCONDITION = NIGHT_SMOOTH\n`);
  return { board, light: { ...p, positions: p.positions.map((v, i) => v + BEFORE * p.normals[i]), materialKey: name || `${NAME}_light`, clear: false } };
}
const isLight = (name) => name === `${NAME}_light`;
module.exports = { IS, wear, frame, isLight };
