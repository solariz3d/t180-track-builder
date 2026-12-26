// app/home/world/outside/landsmall.js: THE LAND ONCE MORE, SMALL (areas/well/): meshes made from the land's own points, in its own metres round its middle; whoever asks scales the group. The large land
// is never all in sight at once and this is, so it is drawn in two ways:
//   await smallSheet({ land, mat, reach, space, breathe })   one mesh, a point every `space` metres of the large land (SHEET): for an eye that looks down on the whole of it. geometry: one made before, for another of them
//   smallTiles({ land, mat, reach, breathe })  -> { group, look(eye), dispose }, for an eye among its rocks: tile by tile, as fine as the eye can use. eye: where it would stand in the large land
// reach: only what lies so near the middle. A tile's points for a spacing are every k-th of its own, and round its edge a skirt that hides the gap to a neighbour of another spacing, as in land.js meshOf.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { TILE_N, COVER } from './land.js';
export const SHEET = 20;                                                     // m of the large land between two of the sheet's points
const V = TILE_N + 1, SPACES = [1.25, 2.5, 5, 10, 20], SEEN = 170;           // a spacing is fine enough from so many times itself off
const EDGES = [(q) => q, (q) => TILE_N * V + q, (q) => q * V, (q) => q * V + TILE_N], ORDER = 0.1;   // drawn when the land is, after what stands on it

export const within = (land, reach) => land.tiles.filter((t) => Math.hypot(Math.max(t.x0, 0, -t.x0 - t.size), Math.max(t.z0, 0, -t.z0 - t.size)) < reach);
// how far apart a tile's points may stand for an eye d metres from it: never finer than it has them
export const spaceFor = (step, d) => { let s = step; for (const q of SPACES) if (q > s && q * SEEN <= d) s = q; return s; };

// every k-th point of a tile: { position, normal, cover } of (n + 1) x (n + 1) points and a skirt, n = TILE_N / k
export function pick(land, t, k) { const n = TILE_N / k, w = n + 1, total = w * w + 4 * w, position = new Float32Array(3 * total), normal = new Int8Array(4 * total), cover = new Uint8Array(4 * total), { h, step } = t, e = Math.max(1, k >> 1), wide = 2 * e * step;
  const put = (o, q, y, own) => { const i = q % V, j = (q - i) / V, x = t.x0 + i * step, z = t.z0 + j * step, gx = i >= e && i + e <= TILE_N ? h[q + e] - h[q - e] : land.at(x + e * step, z) - land.at(x - e * step, z), gz = j >= e && j + e <= TILE_N ? h[q + e * V] - h[q - e * V] : land.at(x, z + e * step) - land.at(x, z - e * step), l = 127 / Math.hypot(gx, wide, gz);
    position[3 * o] = i * step; position[3 * o + 1] = y; position[3 * o + 2] = j * step; normal[4 * o] = -gx * l; normal[4 * o + 1] = wide * l; normal[4 * o + 2] = -gz * l; normal[4 * o + 3] = own; if (t.cover) for (let a = 0; a < COVER; a++) cover[4 * o + a] = t.cover[COVER * q + a]; };
  for (let j = 0, o = 0; j <= n; j++) for (let i = 0; i <= n; i++, o++) { const q = j * k * V + i * k; put(o, q, h[q], 0); }
  const drop = 1.5 + step * 1.6, by = Math.max(8, 80 / step); EDGES.forEach((at, s) => { for (let q = 0; q <= n; q++) { let low = Infinity; for (let j = Math.max(0, q * k - by); j <= Math.min(TILE_N, q * k + by); j++) low = Math.min(low, h[at(j)]); put(w * w + s * w + q, at(q * k), low - drop, 127); } });
  return { position, normal, cover, lo: t.lo - drop, hi: t.hi }; }
// its triangles, the same for every tile; without the skirt for a sheet whose spacing is the same everywhere
export function trisOf(n, skirt = true) { const w = n + 1, out = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; out.push(a, c, b, b, c, d); }
  if (skirt) [(q) => q, (q) => n * w + q, (q) => q * w, (q) => q * w + n].forEach((at, s) => { const o = w * w + s * w; for (let q = 0; q < n; q++) { const a = at(q), b = at(q + 1), c = o + q, d = c + 1; if (s === 0 || s === 3) out.push(a, b, c, b, d, c); else out.push(a, c, b, b, c, d); } }); return out; }

const dress = (p, index, box) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.position, 3)); g.setAttribute('aNor', new THREE.BufferAttribute(p.normal, 4, true)); g.setAttribute('aCover', new THREE.BufferAttribute(p.cover, 4, true)); g.setIndex(index); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); return g; };
const mesh = (g, mat, name) => { const o = new THREE.Mesh(g, mat); o.name = name; o.renderOrder = ORDER; o.raycast = () => {}; return o; };

export async function smallSheet({ land, mat, reach, space = SHEET, geometry = null, breathe = async () => {} }) { if (geometry) return mesh(geometry, mat, 'land-small-sheet');
  const parts = within(land, reach).map((t) => ({ t, k: Math.min(TILE_N, Math.max(1, space / t.step)) })), size = (k) => (TILE_N / k + 1) ** 2, points = parts.reduce((s, { k }) => s + size(k), 0), all = { position: new Float32Array(3 * points), normal: new Int8Array(4 * points), cover: new Uint8Array(4 * points) }, tris = new Map(), index = [], box = new THREE.Box3(); let v = 0;
  // the frame is handed back once the time a piece may take is used up, and not for every tile: there are hundreds, most of them the work of a moment
  let from = performance.now(); for (const { t, k } of parts) { if (performance.now() - from >= (breathe.spell ? breathe.spell() : 1)) { await breathe(); from = performance.now(); } const p = pick(land, t, k), n = size(k); if (!tris.has(k)) tris.set(k, trisOf(TILE_N / k, false)); for (let i = 0; i < n; i++) { all.position[3 * (v + i)] = p.position[3 * i] + t.x0; all.position[3 * (v + i) + 1] = p.position[3 * i + 1]; all.position[3 * (v + i) + 2] = p.position[3 * i + 2] + t.z0; }
    all.normal.set(p.normal.subarray(0, 4 * n), 4 * v); all.cover.set(p.cover.subarray(0, 4 * n), 4 * v); const list = tris.get(k), in_ = (i) => Math.hypot(all.position[3 * (v + i)], all.position[3 * (v + i) + 2]) < reach; for (let i = 0; i < list.length; i += 3) if (in_(list[i]) || in_(list[i + 1]) || in_(list[i + 2])) index.push(list[i] + v, list[i + 1] + v, list[i + 2] + v);   // none that lies wholly past the edge: it would throw a shadow
    box.union(new THREE.Box3(new THREE.Vector3(t.x0, t.lo, t.z0), new THREE.Vector3(t.x0 + t.size, t.hi, t.z0 + t.size))); v += n; }
  return mesh(dress(all, new THREE.BufferAttribute(Uint32Array.from(index), 1), box), mat, 'land-small-sheet'); }

// the face of the cut where it ends: from the ground there down to `low`, so that a rim that is cut through shows rock and not its inside
export function edgeOf(land, reach, low, n) { const position = new Float32Array(6 * (n + 1)), normal = new Int8Array(8 * (n + 1)), cover = new Uint8Array(8 * (n + 1)), index = [], R = reach * 0.9998;
  for (let i = 0; i <= n; i++) { const t = (i % n) * 2 * Math.PI / n, x = R * Math.cos(t), z = R * Math.sin(t); position.set([x, land.at(x, z), z, x, low, z], 6 * i); for (const k of [0, 4]) normal.set([127 * Math.cos(t), 0, 127 * Math.sin(t), 127], 8 * i + k); if (i < n) { const a = 2 * i; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  return { position, normal, cover, index }; }
export function smallEdge({ land, mat, reach, low = -60, n = 2400 }) { const p = edgeOf(land, reach, low, n), g = dress(p, new THREE.BufferAttribute(Uint16Array.from(p.index), 1), new THREE.Box3().setFromArray(p.position)); return mesh(g, mat, 'land-small-edge'); }

export async function smallTiles({ land, mat, reach, breathe = async () => {}, most = 3 }) { const group = new THREE.Group(), index = new Map(), own = within(land, reach).map((t) => ({ t, at: 0, made: new Map() })); group.name = 'land-small-tiles';
  const make = (o, s) => { const { t } = o, k = s / t.step, n = TILE_N / k; if (!index.has(n)) index.set(n, new THREE.BufferAttribute(new Uint16Array(trisOf(n)), 1)); const p = pick(land, t, k), q = mesh(dress(p, index.get(n), new THREE.Box3(new THREE.Vector3(0, p.lo, 0), new THREE.Vector3(t.size, p.hi, t.size))), mat, `land-small-${t.x0}_${t.z0}-${s}`); q.position.set(t.x0, 0, t.z0); q.visible = false; group.add(q); q.updateMatrixWorld(true); o.made.set(s, q); return q; };
  const coarse = (o) => spaceFor(o.t.step, Infinity); let t0 = performance.now(); for (const o of own) { const s = coarse(o); make(o, s).visible = true; o.at = s; if (performance.now() - t0 > 3) { await breathe(); t0 = performance.now(); } }
  // the finest are many points: they go again when the eye has left them
  const look = (eye) => { let left = most; for (const o of own) { const { t } = o, dx = Math.max(t.x0 - eye.x, 0, eye.x - t.x0 - t.size), dz = Math.max(t.z0 - eye.z, 0, eye.z - t.z0 - t.size), d = Math.hypot(dx, dz, Math.max(0, eye.y - t.hi)); let s = spaceFor(t.step, d); if (s > o.at && spaceFor(t.step, d / 1.15) <= o.at) s = o.at; if (s === o.at) continue;
    if (!o.made.has(s)) { if (left <= 0) continue; make(o, s); left--; } o.made.get(o.at).visible = false; o.made.get(s).visible = true; o.at = s; for (const [q, m] of o.made) if (q < 10 && q < s) { m.geometry.dispose(); m.removeFromParent(); o.made.delete(q); } } };
  return { group, look, tris: () => own.reduce((s, o) => s + o.made.get(o.at).geometry.index.count / 3, 0), dispose() { for (const o of own) for (const m of o.made.values()) m.geometry.dispose(); } }; }
