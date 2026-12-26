// app/home/world/outside/seen.js: WHAT THE LAND HIDES FROM EACH PART OF THE HUB, as the card itself saw it. behind.js works out by sums what no eye in the hub can see; this is a table made once, ahead of
// time, of what cannot be seen from one small cell of the hub's room: more of it, and it knows the pieces no sum has a size for. No three.js and no DOM.
//
//   cellAt(x, y, z)          the number of the cell an eye is in, or -1: SIDE m square, in as many layers as TOPS
//   places()                 where the table is measured from: [i, j, layer] each, eyeOf(place) -> [x, y, z]
//   markOf(at)               steps; the last is a word for the land's shape. A table made on another land is not used: then all is drawn that behind.js does not know of
//   keyOf(o)                 a word for one piece of the desert: its names, where it stands, its shape and how many. '' for one that no table may speak of. A piece that has changed has another word
//   packed({ mark, places, hidden })   the table, from what was measured (tools/hub-seen.cjs)       hidden: { key: [numbers of the places it was drawn from and did not show] }
//   opened(table, mark)      { of(key) -> its bits, or null }       hides(bits, cell) -> true when it cannot be seen from there
//
// WHY IT IS SAFE. Only the bare land hides anything in it, and LOWER m lower than it stands: not the building, whose size goes by the number of cars, nor any other thing that may change. A higher eye sees all of
// a height field that a lower one sees, so each layer is measured from above its top. A piece is hidden in a cell only when it showed from none of the nine places in and round it, nor from those above them (a sliver thinner than a point is missed now and then). Whatever
// was not measured is drawn. After a change to the land the table is made anew: bake, then the measuring bench, then node tools/hub-seen.cjs <its file>
export const R = 62, SIDE = 8, TOPS = [4.5, 12], LOWER = 4;   // m; the room behind.js speaks of
const N = 2 * Math.ceil(R / SIDE) + 1, HALF = (N - 1) / 2, MANY = N * N, OVER = 1;   // cells across; m over a layer's top
const within = (i, j) => Math.abs(i) <= HALF && Math.abs(j) <= HALF && Math.hypot(Math.max(0, Math.abs(i) - 0.5), Math.max(0, Math.abs(j) - 0.5)) * SIDE < R;
const numberOf = (i, j, l) => (l * N + i + HALF) * N + j + HALF;
export function cellAt(x, y, z) { const i = Math.round(x / SIDE), j = Math.round(z / SIDE), l = TOPS.findIndex((t) => y < t); return l < 0 || !(y > -1) || !within(i, j) ? -1 : numberOf(i, j, l); }
export function places() { const out = []; for (let l = 0; l < TOPS.length; l++) for (let i = -HALF - 1; i <= HALF + 1; i++) for (let j = -HALF - 1; j <= HALF + 1; j++) { let by = false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) by = by || within(i + a, j + b); if (by) out.push([i, j, l]); } return out; }
export const eyeOf = ([i, j, l]) => [i * SIDE, TOPS[l] + OVER, j * SIDE];

const mixed = () => { let a = 0x9e3779b9, b = 0x85ebca6b; return { add(v) { a = Math.imul(a ^ v, 0x01000193) ^ (a >>> 15); b = Math.imul(b + v, 0x5bd1e995) ^ (b >>> 13); }, word: () => (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36) }; };
const REACH = 7600, EVERY = 40;   // m: the square looked at, and how close
export function* markOf(at) { const h = mixed(); for (let x = -REACH; x <= REACH; x += EVERY) { for (let z = -REACH; z <= REACH; z += EVERY) h.add(Math.round(at(x, z) * 10)); yield; } return h.word(); }

// left out: what follows the eye, what turns to it, what rises and shines through (not what lies FLAT on the land and is only lifted a little), the roads' joined pieces and the land's runs, whose shape changes under one name, and whatever is close by, where the pictures it was measured in end
const NEVER = /^(wild-|desert-ring|desert-beyond|desert-road-|desert-land-run)/, FLAT = /shade|shadow|river|ground|worked|ways/, CLOSE = 100, AWAY = 300;
export function keyOf(o) {
  const g = o.geometry, m = o.material; if (!(o.isMesh || o.isLine) || o.isSkinnedMesh || !g || !g.attributes.position || !m || Array.isArray(m) || m.vertexNode || (m.positionNode && m.transparent && !FLAT.test(o.name))) return '';
  const h = mixed(), e = o.matrixWorld.elements, near = (v) => h.add(Math.round(v * 4)); let top = o, names = '';
  for (let p = o; p; p = p.parent) { if (NEVER.test(p.name)) return ''; if (p.name === 'desert') break; names += p.name + '<'; top = p; }
  const s = o.isInstancedMesh ? o.boundingSphere : g.boundingSphere;   // three makes it when it first asks whether the piece is in a picture
  if (o.frustumCulled) { if (!s) return ''; const { x, y, z } = s.center, k = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])); if (Math.hypot(e[0] * x + e[4] * y + e[8] * z + e[12], e[2] * x + e[6] * y + e[10] * z + e[14]) - s.radius * k < R + CLOSE) return ''; for (const v of [x, y, z, s.radius]) near(v); }
  else if (Math.hypot(top.matrixWorld.elements[12], top.matrixWorld.elements[14]) < AWAY) return '';   // never cut from a picture, so nobody knows its size: only in a place that is far off as a whole
  for (let i = 0; i < names.length; i++) h.add(names.charCodeAt(i)); for (const v of e) h.add(Math.round(v * 100));
  h.add(g.index ? g.index.count : 0); h.add(g.attributes.position.count); h.add(Number.isFinite(g.drawRange.count) ? g.drawRange.count : -1); h.add(g.drawRange.start); h.add(o.isInstancedMesh ? o.count : 0); h.add(Number.isFinite(g.instanceCount) ? g.instanceCount : 0);
  if (o.isInstancedMesh && o.count) for (const n of [0, o.count - 1]) for (let k = 12; k < 15; k++) near(o.instanceMatrix.array[16 * n + k]);
  if (g.isInstancedBufferGeometry) for (const k in g.attributes) { const a = g.attributes[k]; if (a.isInstancedBufferAttribute) for (const n of [0, Math.min(a.count, g.instanceCount) - 1]) for (let q = 0; q < Math.min(3, a.itemSize); q++) near(a.array[n * a.itemSize + q] || 0); }
  return h.word();
}

const BYTES = Math.ceil(TOPS.length * MANY / 8);
export function packed({ mark, places: from, hidden }) {
  const at = new Map(from.map((p, n) => [p.join(' '), n])), keys = {};
  for (const [key, list] of Object.entries(hidden)) { const no = new Set(list), bits = new Uint8Array(BYTES); let any = false;
    for (let l = 0; l < TOPS.length; l++) for (let i = -HALF; i <= HALF; i++) for (let j = -HALF; j <= HALF; j++) { if (!within(i, j)) continue; let all = true; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let h = l; h < TOPS.length; h++) all = all && no.has(at.get([i + a, j + b, h].join(' ')));
      if (all) { const n = numberOf(i, j, l); bits[n >> 3] |= 1 << (n & 7); any = true; } }
    if (any) keys[key] = btoa(String.fromCharCode(...bits)); }
  return { mark, side: SIDE, tops: TOPS, keys };
}
export function opened(table, mark) {
  if (!table || table.mark !== mark || table.side !== SIDE || String(table.tops) !== String(TOPS)) return null;
  return { of(key) { const t = key && Object.prototype.hasOwnProperty.call(table.keys, key) ? atob(table.keys[key]) : null; return t && t.length === BYTES ? Uint8Array.from(t, (c) => c.charCodeAt(0)) : null; } };
}
export const hides = (bits, cell) => cell >= 0 && (bits[cell >> 3] >> (cell & 7) & 1) === 1;
