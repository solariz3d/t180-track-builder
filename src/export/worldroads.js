// worldroads.js: THE WORLD'S ROADS, AND WHAT STANDS BESIDE THEM, AS PIECES a kn5 can hold (worldplace.js meshesOf joins them). Pure: from the numbers the desert keeps.
//
//   roadPieces(kept, { paved, lift })   the tar or the packed earth of outside/landdraw.js roadsToKeep, one piece: uvs into roadPicture's picture, so that every line lies where the hub draws it.
//                                       Where a road gives way to another it is left out, as in the hub. lift: m over the ground
//   roadPicture()                       { width, height, rgba }: COLUMNS side by side, each a road from edge to edge; it repeats every REPEAT metres along the road
//   sidePieces(bags, level)             { pieces, materials }: outside/made.js sidesOf's bags of one level ('close' | 'near' | 'far'), each a piece with a plain colour. What is light or shade is not in them
//   SIDE_LEFT                           the bags that are left out, and why
'use strict';

// a line's sizes as roadside/ring/kept.js LINE and DASH and ranks.js linesOn have them; a road of WIDE metres stands for all, and on another the lines are as much wider as it is
const LINE = { at: 0.35, half: 0.09 }, DASH = { every: 9, long: 3 }, TWIN = { at: 0.16, half: 0.06 }, WIDE = 8, REPEAT = DASH.every;
const COLUMNS = ['earth', 'tar', 'edges', 'dashed', 'double'], ACROSS = 8, PX = { w: 256, h: 512 }, RIM = 0.03;   // ACROSS: columns the picture has room for; RIM: the share of a column kept clear at each side, or a smaller copy of the picture mixes two roads
const EARTH = [0.475, 0.28, 0.17], TAR = [0.09, 0.083, 0.076], WHITE = [0.5, 0.48, 0.44], YELLOW = [0.5, 0.31, 0.06];   // linear
const srgb = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));

function roadPicture() {
  const width = ACROSS * PX.w, height = PX.h, rgba = new Uint8Array(width * height * 4);
  // how much of a dot, `size` metres wide and x metres from a line's middle, the line covers
  const covers = (x, half, size) => Math.max(0, Math.min(1, (half - Math.abs(x)) / size + 0.5)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const c = Math.floor(x / PX.w), kind = COLUMNS[c] || 'tar', v = (((x % PX.w) + 0.5) / PX.w - 0.5) / (1 - 2 * RIM) * WIDE, s = (y + 0.5) / height * REPEAT, dx = WIDE / PX.w, ds = REPEAT / height; let col = kind === 'earth' ? EARTH : TAR;
    if (c >= 2 && kind !== 'tar') { col = mix(col, WHITE, covers(WIDE / 2 - LINE.at - Math.abs(v), LINE.half, dx)); if (kind === 'dashed') col = mix(col, YELLOW, covers(v, LINE.half, dx) * covers(s - REPEAT / 2, DASH.long / 2, ds)); if (kind === 'double') col = mix(col, YELLOW, covers(Math.abs(v) - TWIN.at, TWIN.half, dx)); }
    rgba.set([...col.map(srgb), 0], 4 * (y * width + x)); }
  return { width, height, rgba };
}

const KEPT = new Set(['the drive']);   // what somebody looks after has its lines from another shader (roadside/ring/kept.js paintOn): the same ones
const GIVEN = -0.5, CLEAR = 0.9;   // m from the edge of the road it gives way to: under GIVEN it is gone, under CLEAR it has no lines (ranks.js gives, linesOn)
function roadPieces({ lengths }, { paved, lift = 0 }) {
  const P = [], N = [], U = [], I = [];
  for (const { attributes: A, index, data = {} } of lengths) { const pos = A.position[0], nor = A.normal[0], road = A.aRoad[0], rank = A.aRank && A.aRank[0], dress = A.aDress && A.aDress[0], put = new Map();
    for (let t = 0; t < index.length; t += 3) { const v = [index[t], index[t + 1], index[t + 2]], mean = (a, k) => (a[4 * v[0] + k] + a[4 * v[1] + k] + a[4 * v[2] + k]) / 3; let col = 0;
      if (paved) { if (rank && v.every((q) => rank[4 * q + 2] < GIVEN)) continue; const mid = dress ? mean(dress, 0) : 0; col = !rank || (mean(rank, 3) < 0.5 && !KEPT.has(data.road)) || v.some((q) => rank[4 * q + 2] < CLEAR) ? 1 : mid < 0.5 ? 2 : mid < 1.5 ? 3 : 4; }
      for (const q of v) { const id = q * ACROSS + col; let k = put.get(id); if (k === undefined) { put.set(id, k = P.length / 3); const half = road[4 * q + 2] || 1, x = Math.max(-0.5, Math.min(0.5, road[4 * q] / (2 * half)));
        P.push(pos[3 * q], pos[3 * q + 1] + lift, pos[3 * q + 2]); N.push(nor[3 * q], nor[3 * q + 1], nor[3 * q + 2]); U.push((col + 0.5 + x * (1 - 2 * RIM)) / ACROSS, road[4 * q + 1] / REPEAT); } I.push(k); } } }
  return I.length ? [{ positions: new Float32Array(P), normals: new Float32Array(N), uvs: new Float32Array(U), indices: new Uint32Array(I), materialKey: 'road', what: paved ? 'tar' : 'earth', both: false, clear: false }] : [];
}

const SIDE = { steel: [0.36, 0.36, 0.35], concrete: [0.42, 0.39, 0.35], stone: [0.47, 0.33, 0.24], net: [0.16, 0.11, 0.08], sheet: [0.5, 0.45, 0.3], lens: [0.9, 0.85, 0.7], land: [0.5, 0.26, 0.15] };   // roadside/index.js PLAIN; land: the rock laid behind a wall
const SIDE_LEFT = { light: 'light laid over what is there', shade: 'shade laid over what is there', halo: 'glow or vapour' }, TINTS = 8;
function sidePieces(bags, level) {
  const pieces = [], materials = {};
  for (const b of bags) { if (b.level !== level || SIDE_LEFT[b.mat]) continue; if (!SIDE[b.mat]) throw new Error(`worldroads: nothing is known of ${b.mat} beside a road`);
    for (const m of b.list) { const n = m.position.length / 3, index = m.index ? Uint32Array.from(m.index) : Uint32Array.from({ length: m.turn }, (_, i) => i), normals = m.normal || Float32Array.from({ length: 3 * n }, (_, i) => m.aNor[4 * Math.floor(i / 3) + i % 3] / 127), by = new Map();
      // a piece's own shade: aMark's first number, how much darker it is than its kind
      for (let t = 0; t < index.length; t += 3) { const k = m.aMark ? Math.round(TINTS * Math.max(0, Math.min(1, m.aMark[4 * index[t]]))) : 0; if (!by.has(k)) by.set(k, []); by.get(k).push(index[t], index[t + 1], index[t + 2]); }
      for (const [k, ix] of by) { const key = `side-${b.mat}-${k}`; materials[key] = { colour: SIDE[b.mat].map((v) => +(v * (1 - k / TINTS)).toFixed(4)), from: `roadside/index.js PLAIN ${b.mat}` }; pieces.push({ positions: m.position, normals, uvs: new Float32Array(2 * n), indices: Uint32Array.from(ix), materialKey: key, what: `roadside: ${b.mat}`, both: b.mat === 'net', clear: false }); } } }
  return { pieces, materials };
}

module.exports = { roadPieces, roadPicture, sidePieces, SIDE_LEFT, COLUMNS, REPEAT };
