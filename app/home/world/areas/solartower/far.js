// app/home/world/areas/solartower/far.js: THE POWER BLOCK AND THE GATE FROM AFAR, each joined into one piece a surface (kit.join). index.js shows them in place of block.js' near
// ones, each once its own nearest edge is so many metres off (SWITCH). The mirrors have a far version of their own (field.js), and so has the tower (its two shapes): neither is here.
//
//   farther(d, fov, was, at) -> true past `at`     d in metres. A long lens brings a thing closer, so it counts as closer; the way out is a little further than the way in
//   toBlock(eye), toGate(eye)                     metres from an eye in the area's own frame to the nearest edge of each
//   fewer(THREE, geometry, n)                     every n-th leaf of a plant, each as much larger as makes up for the rest
//   makeFar({ ctx, kit, shadow, gateShadow, shapes, stood, bushes, looks, rest }) -> { block, gate, dispose }     rest(): awaited between its pieces, since the hub is drawing meanwhile
//     stood    what block.js stands and where, by name: { part, far, places, wear }       bushes  the terrace's: { part, places }       looks  block.js' wear
//
// WHAT IS LEFT OUT is about a pixel wide from there: the bollards, the pallets, the weed against the fence. The fence keeps every
// bar, each a flat strip as wide as it is: fewer and broader ones made a neat grid of what is ragged.
import { listOf, partOf, geo } from '../../kit/index.js';
import { FENCE, GATE } from './layout.js';

export const SWITCH = { block: 700, gate: 400 }, OUT = 1.06, LENS = Math.tan(45.7 / 2 * Math.PI / 180);   // the view the metres are meant for
const BLOCK_R = 110, WING = 3 * GATE.bays + GATE.half;   // m: how far out the buildings stand; how far to either side the fence runs
export const toBlock = (e) => Math.hypot(Math.max(0, Math.hypot(e.x, e.z) - BLOCK_R), Math.max(0, e.y - 20));
export const toGate = (e) => Math.hypot(Math.max(0, Math.abs(e.x) - WING), e.y, e.z - FENCE);
export const farther = (d, fov, was, at) => d * Math.min(1, Math.tan(fov / 2 * Math.PI / 180) / LENS) > (was ? at : at * OUT);

export function fewer(THREE, g, n) {
  const ix = g.index ? g.index.array : null, count = (ix ? ix.length : g.attributes.position.count) / 3, keep = []; for (let t = 0; t < count; t += n) for (let k = 0; k < 3; k++) keep.push(ix ? ix[3 * t + k] : 3 * t + k);
  const out = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) { const f = new Float32Array(keep.length * a.itemSize); keep.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(v, c); }); out.setAttribute(name, new THREE.BufferAttribute(f, a.itemSize)); }
  const p = out.attributes.position.array, grow = Math.sqrt(count * 3 / keep.length); for (let t = 0; t < p.length; t += 9) for (let c = 0; c < 3; c++) { const m = (p[t + c] + p[t + 3 + c] + p[t + 6 + c]) / 3; for (let k = 0; k < 9; k += 3) p[t + k + c] = m + (p[t + k + c] - m) * grow; }
  return out;
}

export async function makeFar({ ctx, kit, shadow, gateShadow, shapes, stood, bushes, looks, rest = async () => {} }) {
  const { THREE } = ctx, geos = [], keep = (g) => { geos.push(g); return g; };
  // a plain shape in boxes without a bottom: [w, h, d, x, y (its foot), z]
  const boxes = (name, list) => partOf(name, Object.entries(list).flatMap(([surface, l]) => l.map(([w, h, d, x, y, z]) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), ix = [...g.index.array]; g.setIndex([...ix.slice(0, 18), ...ix.slice(24)]); return { geometry: keep(geo(g, { box: true })), surface }; })));
  const bar = (w, h, x, y) => ({ geometry: keep(geo(new THREE.PlaneGeometry(w, h).translate(x, y, 0), { box: true })), surface: 'bars' });
  const post = new THREE.BoxGeometry(0.07, 2.6, 0.1).translate(-1.5, 1.14, 0); post.setIndex([...post.index.array].filter((_, i) => i < 12 || i >= 24));   // no top, no bottom
  const lamp = boxes('yard-lamp-far', { steel: [[0.14, 7.8, 0.14, 0, 0, 0], [0.12, 0.1, 1.2, 0, 7.75, 0.6]] });
  const own = { yard_lamp: lamp, cable_drum: boxes('drum-far', { steel: [[1.2, 1.9, 1.5, 0, 0, 0]] }), spare_facets: boxes('facets-far', { steel: [[2.3, 1.7, 0.9, 0, 0.1, 0]] }), portable_loo: boxes('loo-far', { steel: [[1.2, 2.6, 1.2, 0, 0, 0]] }),
    fence_bay: partOf('fence-far', [{ geometry: keep(geo(post, { box: true })), surface: 'bars' }, ...[0.08, 0.62, 1.16, 1.7, 2.12].map((y) => bar(3, 0.04, 0, y)), ...Array.from({ length: 9 }, (_, i) => bar(0.02, 2.07, -1.2 + 0.3 * i, 1.085))]), sign_blank: boxes('sign-far', { painted: [[2, 1.24, 0.07, 0, 1.26, 0]], steel: [[0.08, 1.3, 0.08, -0.7, 0, 0], [0.08, 1.3, 0.08, 0.7, 0, 0]] }) };
  const GONE = new Set(['bollard', 'pallet_stack']), leafy = (name, part) => partOf(name, part.prims.map((q) => ({ geometry: keep(fewer(THREE, q.geometry, 10)), surface: 'green' })));

  // a few surfaces for all of it: what is small wears the nearest of them and not its own
  const wear = { ...looks.pale, hot: { as: 'painted', ...looks.hot.painted }, bars: { ...looks.pale.steel, twoSided: true }, asphalt: {}, gravel: {}, green: { as: 'painted', tint: [0.14, 0.24, 0.07], rust: 0, wear: 0, dust: 0.12, streak: 0, low: [0, 0], twoSided: true, vary: 0.25 } };
  const dressed = (shade, rename = {}) => (s) => { const n = rename[s] || s, { as = n, ...o } = wear[n] || {}; if (!wear[n]) throw new Error(`the far power block has no surface ${n}`); return kit.surface(as, { ...o, copies: 'joined', far: true, shadow: shade }); };
  const joined = async (name, things, shade) => { const o = await kit.joinSoon(rest, listOf(Object.fromEntries(Object.entries(things).map(([k, t]) => [k, t.places]))), Object.fromEntries(Object.entries(things).map(([k, t]) => [k, { part: t.part, dress: dressed(shade, t.rename) }])), { name, cast: false }); o.traverse((q) => { q.userData.noShadow = true; }); return o; };
  const from = (list, rename = {}) => Object.fromEntries(Object.entries(list).filter(([n]) => !GONE.has(n.split(' ')[0])).map(([n, { far, places, hot }]) => { const part = own[n.split(' ')[0]] || far; if (!part) throw new Error(`the power block's ${n} has no shape for afar`); return [n, { part, places, rename: hot ? { painted: 'hot' } : rename }]; }));

  const { basin, plants } = shapes; await rest(); const block = await joined('solartower-block-far', { ...from(stood.block), basin, plants: { part: leafy('hall-plants-far', plants.part), places: plants.places }, bush: { part: leafy('bush-far', bushes.part), places: bushes.places } }, shadow);
  const gate = await joined('solartower-gate-far', from(stood.gate, { steel: 'bars', concrete: 'bars' }), gateShadow);
  return { block, gate, dispose: () => geos.forEach((g) => g.dispose()) };
}
