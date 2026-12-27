// app/home/world/outside/behind.js: WHAT NO EYE IN THE HUB CAN SEE, BECAUSE ROCK STANDS BEFORE IT. The hub lies in a bowl of buttes, and most of what is built out there is behind them; the camera's own cut
// (what lies outside the picture) knows nothing of that, so in a shot inside the hub far more was drawn than showed. The land never moves and an eye in the hub stays in a small room (ROOM), so it is
// worked out once, when every place stands, and holds for every eye in that room: nothing is asked while a frame is drawn, and nothing comes in late as the eye goes out, for from the
// room's own edge the thing is still behind the rock.
//
//   skyline({ at, cell })        steps; the last holds the table for the eyes of one cell of the room (cellsOf(ROOM)). at(x, z): the land's height
//   footOf(parts)                a thing's footprint: { squares, add }, squares of CELL m with the highest point in each. A part: [x0, z0, x1, z1, top]
//   isBehind(table, foot)        true only when no point of it can be seen from anywhere in that cell
//   createBehind({ at, camera, root, table }) -> { find(breathe), before(), after(), on(yes), pieces(), state() }       table: async () -> seen.js's, or null. Where it is of this land it says all there is to say, and no sum is done
//     find(breathe)   awaits breathe() after every WORK ms: looks at everything under root. For when all places stand
//     more(breathe, group)   the same for a place that came in since, where the table says it all; where it does not, that place is drawn as ever
//     before()     as the hub's camera is about to draw: what is behind the rock is in no layer from then on, while that eye is in the room (and by the table, while it is in that cell)
//     after()      as any other camera is about to draw the same scene (a reflection): all of it is back
//
// HOW. For each cell of the room the land's height is read along RAYS directions. The line from an eye anywhere in the cell to a thing passes the ground between them no further to the side
// than the cell is wide, so the lowest land in that breadth is what surely stands in its way. The highest of those, as a slope from the room's top, is the skyline up to each distance; a thing is
// behind it when every one of its squares lies under it, all the way across. In doubt it is seen: SLACK is taken off the rock, and PAD put on the thing.
// LEFT ALONE: what the shader moves and lets shine through (steam, glows), lists that follow the eye (the wild plants), what is never cut from a picture, and whatever has moved since it was looked at.
import { rowsOf } from '../kit/reads.js';
import { cellAt, hides, keyOf, markOf, opened, wordOf } from './seen.js';

export const ROOM = { r: 62, y: 12 };   // m: the round slab and a camera over its roof
const RAYS = 1440, FROM = 140, STEP = 20, MANY = 400, CELL = 40, CUT = 21, SLACK = 4, PAD = 8;   // from FROM m out, every STEP m; PAD: a road is lifted toward the eye by 4 m at 6 km (landdraw.js roadLift), a panel turns about its foot
const TURN = 2 * Math.PI, LOOKS = 128, EASY = 1024, WORK = 1;   // things a frame looked at for having moved; triangles of a thing between two looks at the clock; ms

// the room in squares of CUT m, each with an eye anywhere in it: a wide one sees round more of a butte's edge than any one eye does
export function cellsOf({ r, y }, side = CUT) { const out = [], n = Math.ceil(r / side); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const x = i * side, z = j * side; if (Math.hypot(Math.max(0, Math.abs(x) - side / 2), Math.max(0, Math.abs(z) - side / 2)) < r) out.push({ x, z, r: side * Math.SQRT1_2, y }); } return out; }

export function* skyline({ at, cell: { x, z, r, y } }) {
  const H = new Float32Array(RAYS * MANY), Q = new Float32Array(RAYS * MANY);
  for (let a = 0; a < RAYS; a++) { const c = Math.cos(a / RAYS * TURN), s = Math.sin(a / RAYS * TURN); for (let i = 0; i < MANY; i++) { const d = FROM + i * STEP; H[a * MANY + i] = at(x + c * d, z + s * d); } if (a % 4 === 3) yield; }
  for (let i = 0; i < MANY; i++) { const d = FROM + i * STEP, w = Math.ceil(r / d / TURN * RAYS) + 1;
    for (let a = 0; a < RAYS; a++) { let low = Infinity; for (let k = -w; k <= w && low > y; k++) low = Math.min(low, H[(a + k + RAYS) % RAYS * MANY + i]); Q[a * MANY + i] = Math.max((low - SLACK - y) / (d + r), i ? Q[a * MANY + i - 1] : 0); } if (i % 4 === 3) yield; }
  return { x, z, r, y, Q };
}

export function footOf(parts = []) {
  const m = new Map(), add = (x0, z0, x1, z1, top) => { if (!(Math.abs(top) < 1e5 && x1 - x0 < 1e5 && z1 - z0 < 1e5)) throw new Error('behind: a thing without a size');
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = (i + 4096) * 8192 + j + 4096, was = m.get(k); if (was === undefined || was < top) m.set(k, top); } };
  for (const p of parts) add(...p); return { squares: m, add };
}

const HALF = CELL * Math.SQRT1_2;
export function isBehind({ x, z, r, y, Q }, { squares }) {
  if (!squares.size) return false;
  for (const [k, top] of squares) { const X = (Math.floor(k / 8192) - 4096 + 0.5) * CELL, Z = (k % 8192 - 4096 + 0.5) * CELL;
    const dx = X - x, dz = Z - z, near = Math.hypot(dx, dz) - HALF - r, i = Math.min(MANY - 1, Math.floor((near - FROM) / STEP) - 1); if (i < 0) return false;
      const slope = Math.max(0, top + PAD - y) / near, half = (HALF + r) / near / TURN * RAYS + 1, mid = Math.atan2(dz, dx) / TURN * RAYS;
      for (let a = Math.floor(mid - half), end = Math.ceil(mid + half); a <= end; a++) if (!(Q[((a % RAYS) + RAYS) % RAYS * MANY + i] > slope)) return false; }
  return true;
}

const GOES = (o) => { const m = o.material; return !m || Array.isArray(m) || m.vertexNode || (m.positionNode && m.transparent && !o.userData.road); };
const leftAlone = (o) => !(o.isMesh || o.isLine) || o.isSkinnedMesh || o.geometry.isInstancedBufferGeometry || !o.frustumCulled || !o.geometry.attributes.position || !o.layers.isEnabled(0) || GOES(o);

const boxOf = (b, e) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = -Infinity; for (let c = 0; c < 8; c++) { const x = c & 1 ? b.max.x : b.min.x, y = c & 2 ? b.max.y : b.min.y, z = c & 4 ? b.max.z : b.min.z, X = e[0] * x + e[4] * y + e[8] * z + e[12], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z); top = Math.max(top, e[1] * x + e[5] * y + e[9] * z + e[13]); } return [x0, z0, x1, z1, top]; };
const sized = (P, n) => { const b = { min: { x: Infinity, y: Infinity, z: Infinity }, max: { x: -Infinity, y: -Infinity, z: -Infinity } }; for (let i = 0; i < n; i++) ['x', 'y', 'z'].forEach((k, q) => { const v = P.a[P.from + i * P.step + q]; b.min[k] = Math.min(b.min[k], v); b.max[k] = Math.max(b.max[k], v); }); return Number.isFinite(b.min.x + b.min.y + b.min.z + b.max.x + b.max.y + b.max.z) ? b : null; };
// the parts of a thing in the world, in steps: a triangle's own box, a copy's box, and of the land its own heights. A shape whose numbers were let go once the card had them has its box alone
export function* standing(o, at, add) { const g = o.geometry, M = o.matrixWorld.elements, p = g.attributes.position, P = rowsOf(p), there = P.a.length >= p.count * P.step;
  if (o.userData.lies) { const [x0, z0, x1, z1] = o.userData.lies;   // a piece of the land: the square it says it is (landdraw.js), by the land's own heights
    for (let x = x0; x < x1; x += CELL) { for (let z = z0; z < z1; z += CELL) { let top = -Infinity; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) top = Math.max(top, at(x + i * CELL / 4, z + j * CELL / 4)); add(x, z, Math.min(x1, x + CELL), Math.min(z1, z + CELL), top); } yield; } return; }
  const own = g.boundingBox || (there ? sized(P, p.count) : null); if (!own) return;   // (not by three's own call, which complains of a point without a place: some shape out there has one, and is drawn as ever)
  if (o.isInstancedMesh) { const I = o.instanceMatrix.array, E = new Array(16); if (I.length < 16 * o.count) return; for (let n = 0; n < o.count; n++) { const s = 16 * n; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) E[4 * c + r] = M[r] * I[s + 4 * c] + M[4 + r] * I[s + 4 * c + 1] + M[8 + r] * I[s + 4 * c + 2] + M[12 + r] * I[s + 4 * c + 3]; add(...boxOf(own, E)); if (n % 256 === 255) yield; } return; }
  const ix = g.index ? g.index.array : null; if (!there || (ix && ix.length < g.index.count)) { add(...boxOf(own, M)); return; }
  const from = g.drawRange.start, to = Math.min(ix ? ix.length : p.count, from + g.drawRange.count), by = o.isMesh ? 3 : 1;   // a line's points one by one would leave out what is between them: its box
  if (by === 1) { add(...boxOf(own, M)); return; }
  for (let t = from, done = 0; t + by <= to; t += by) { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = -Infinity;
    for (let q = 0; q < by; q++) { const a = P.from + (ix ? ix[t + q] : t + q) * P.step, x = P.a[a], y = P.a[a + 1], z = P.a[a + 2], X = M[0] * x + M[4] * y + M[8] * z + M[12], Z = M[2] * x + M[6] * y + M[10] * z + M[14]; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z; top = Math.max(top, M[1] * x + M[5] * y + M[9] * z + M[13]); }
    add(x0, z0, x1, z1, top); if (++done % EASY === 0) yield; } }

const wears = (o) => (o.userData.lies ? {} : { shape: o.geometry, copies: o.instanceMatrix ? o.instanceMatrix.version : 0, many: o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 0 });
const LAYER = 1;   // the layer the hub's camera looks at, as a mask: layer 0
export function createBehind({ at, camera, root, table = null, say = (t) => console.error(t) }) {
  let list = [], live = true, now = null, next = 0, gone = false, told0 = null; const known = new WeakSet();   // now: the cell the layers are set for, null while everything is there
  const use = (l) => { after(); list = l; next = 0; };
  // the table is of this very land or it is let be; a piece it does not know as it stands now is drawn
  const fromTable = async (rest) => { try { const told = table && await table(); if (!told) return null; const it = markOf(at); let s; while (!(s = it.next()).done) { await rest(); if (gone) return null; } const T = opened(told, s.value); if (!T) return null;
      told0 = T; root.updateWorldMatrix(true, true); return await asked(T, root, rest);
    } catch (e) { say(`the table of what the land hides is let be: ${e.message}`); return null; } };
  const asked = async (T, from, rest) => { const all = [], out = []; from.traverse((o) => { if ((o.isMesh || o.isLine) && !known.has(o)) { all.push(o); known.add(o); } }); for (const o of all) { const on = o.layers.isEnabled(0), always = on && T.always(wordOf(o)), bits = on && !always ? T.of(keyOf(o)) : null; if (always || bits) out.push({ o, bits, off: false, was: { at: Float32Array.from(o.matrixWorld.elements), ...wears(o) } }); await rest(); if (gone) return null; } return out; };
  const more = async (breathe, group) => { if (!told0) return; let t0 = performance.now(); const l = await asked(told0, group, async () => { if (performance.now() - t0 < WORK) return; await breathe(); t0 = performance.now(); }); if (l) { list.push(...l); now = now === null ? null : -1; } };   // (-1: no cell: the next frame sets every layer anew)
  const find = async (breathe) => { let t0 = performance.now(); const rest = async () => { if (performance.now() - t0 < WORK) return; await breathe(); t0 = performance.now(); }; let left = [];
    const byTable = await fromTable(rest); if (gone) return; if (byTable) { use(byTable); return; }
    const all = [], go = (o) => { if (/^wild-/.test(o.name)) return; if (!leftAlone(o)) all.push(o); o.children.forEach(go); }; root.updateWorldMatrix(true, true); go(root);
    for (const o of all) { const foot = footOf(); try { for (const _ of standing(o, at, foot.add)) { await rest(); if (gone) return; } } catch (e) { say(`${o.name || o.type} is drawn whether it shows or not: ${e.message}`); continue; } if (foot.squares.size) left.push({ o, foot, was: { at: Float32Array.from(o.matrixWorld.elements), ...wears(o) } }); await rest(); if (gone) return; }
    // one cell of the room after another, and each asked only of what every one before it does not see: a table is 2.3 MB and is let go at once
    for (const cell of cellsOf(ROOM)) { const it = skyline({ at, cell }); let t; while (!(t = it.next()).done) { await rest(); if (gone) return; } const still = []; for (const l of left) { if (isBehind(t.value, l.foot)) still.push(l); await rest(); if (gone) return; } left = still; }
    use(left.map(({ o, was }) => ({ o, was, bits: null, off: false }))); };
  const inRoom = () => { const e = camera.matrixWorld.elements; return Math.hypot(e[12], e[14]) < ROOM.r && e[13] < ROOM.y; };
  // what has moved since it was looked at, or has another shape or other copies, is let go for good: a train, a door. (The land's pieces change their shapes and stay where they lie)
  const stands = ({ o, was }) => { const e = o.matrixWorld.elements, now = wears(o); for (let i = 0; i < 16; i++) if (Math.abs(e[i] - was.at[i]) > 1e-3 * Math.max(1, Math.abs(was.at[i]))) return false; return now.shape === was.shape && now.copies === was.copies && !(now.many > was.many); };
  const put = (l, off) => { if (l.off === off) return; l.off = off; if (off) l.o.layers.mask &= ~LAYER; else l.o.layers.mask |= LAYER; };
  const after = () => { if (now === null) return; for (const l of list) put(l, false); now = null; };
  const before = () => { if (!live || !list.length || !inRoom()) { after(); return; }
    for (let k = Math.min(LOOKS, list.length); k > 0; k--) { next = (next + 1) % list.length; const l = list[next]; if (stands(l)) continue; put(l, false); list.splice(next, 1); if (!list.length) return; next %= list.length; }
    const e = camera.matrixWorld.elements, cell = cellAt(e[12], e[13], e[14]); if (cell === now) return; now = cell; for (const l of list) put(l, !l.bits || hides(l.bits, cell)); };
  return { find, more, before, after, on: (yes) => { live = !!yes; }, pieces: () => list.map(({ o }) => o), state: () => ({ behind: list.length, byTable: list.filter((l) => l.bits).length, away: now !== null, off: list.filter((l) => l.off).length, names: list.map(({ o }) => o.name) }), dispose: () => { gone = true; after(); list = []; } };
}
