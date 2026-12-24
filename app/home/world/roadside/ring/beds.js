// app/home/world/roadside/ring/beds.js: THE GREEN ALONG THE DRIVE: date palms, low olive trees, grey shrubs and dry grass in loose clumps on both sides of it, round the
// fountain's circle and in the middle of the round place. The plants are the farms' own (areas/farms/plants.js, leaves.js), stood as the kit's lists.
//
//   bedPlaces({ land, seed }) -> { palm, tree, shrub, grass }   where each stands: [{ x, y, z, yaw, scale, tone: [a, b] }], metres. Pure, so node can check it
//   opens(d, v)       true where a tall thing may stand: it would hide neither the fountain nor the dam from the hub's gate
//   frame             { place(d, v) -> [x, z], local(x, z) -> [d, v] }: d metres out from the hub along the drive, v across it
//   clump(R, put, at, how), rng, KEEP     what round_hub.js plants with too
//   makeBeds({ kit, TSL, land, breathe, shadow, more }) -> { group, places, dispose }      awaited; touches no scene. more: other places (round_hub.js) to stand in the same
//                     lists, so both together are six draws
//   stand(places, tools, { name }) -> the same, for any such places                         shapes and materials are made once a kit
// NOTHING IN ROWS: a clump comes every 5 to 13 m with gaps between, its middle wanders, and no two hold the same. The drive itself stays open for its whole length.
import { DRIVE } from '../../outside/network.js';
import { PATH } from '../../outside/land.js';
import { AREAS } from '../../areas/plan.js';
import { listOf } from '../../kit/list.js';

const A = PATH.gate * Math.PI / 180, C = Math.cos(A), S = Math.sin(A), TAU = 2 * Math.PI, AT = Math.hypot(...DRIVE.fountain.at), ROUND = Math.hypot(...DRIVE.round.at);
export const frame = { place: (d, v) => [d * C - v * S, d * S + v * C], local: (x, z) => [x * C + z * S, z * C - x * S] };
export const KEEP = { drive: 17.9, from: 80, to: 297, bed: [18.6, 25], circle: [DRIVE.circle.r + DRIVE.circle.w / 2 + 3.6, 57.5], round: DRIVE.round.r - DRIVE.round.w / 2 - 1.6 };   // m: nothing nearer the middle of the drive (its long pools end at 17); where the beds begin and end along it, the last before the river's bank falls; how far out they lie; the ring of ground round the fountain's circle; the round place's middle
const EYE = 56, RING = 33, DAM = 9 * Math.PI / 180, CROWN = 4;   // m out, the gate; the half width of the fountain's pool as it is seen from there; what the dam takes to each side of its middle, and room; how wide a crown is
export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function opens(d, v) {
  if (Math.abs(v) < KEEP.drive) return false; const dam = frame.local(AREAS.dam.x, AREAS.dam.z), off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (const eye of [EYE - 8, EYE, EYE + 8]) { const far = Math.hypot(d - eye, v), wide = CROWN / Math.max(far, CROWN), to = Math.atan2(v, d - eye);
    if (d < AT && d > eye && Math.abs(to) - wide < Math.atan(RING / (AT - eye))) return false; if (off(to, Math.atan2(dam[1], dam[0] - eye)) - wide < DAM) return false; }
  return true;
}

// one clump at `at` (a place in whatever frame put() reads): a few tall things close together, shrubs under and beside them, grass thinning out from it
export function clump(R, put, [a, b], { tall = null, n = 1, shrubs = 6, grass = 8, wide = 5 }) {
  const near = (r) => { const t = R() * TAU, q = r * Math.sqrt(R()); return [a + q * Math.cos(t) * 1.35, b + q * Math.sin(t) * 0.8]; };
  if (tall) for (let i = 0; i < n; i++) { const t = i * 2.4 + R(), q = i ? 1.6 + R() * 1.6 : 0; put(tall, a + q * Math.cos(t) * 1.4, b + q * Math.sin(t), tall === 'palm' ? 0.72 + R() * 0.42 : 0.78 + R() * 0.45); }
  for (let i = 0; i < shrubs; i++) put('shrub', ...near(wide), 0.7 + R() * R() * 1.15); for (let i = 0; i < grass; i++) put('grass', ...near(wide * 1.35), 0.65 + R() * 0.8);
}

export function bedPlaces({ land, seed = 11 } = {}) {
  if (!land || typeof land.at !== 'function') throw new Error('beds: needs the land'); const R = rng(seed), out = { palm: [], tree: [], shrub: [], grass: [] };
  const free = (d, v) => { const q = Math.hypot(d - AT, v), c = Math.hypot(d - ROUND, v); if (c < KEEP.round) return true; return Math.abs(v) >= KEEP.drive && Math.abs(v) < 62 && d >= KEEP.from - 6 && d <= KEEP.to + 2 && q > KEEP.circle[0]; };
  const apart = (list, x, z, m) => list.every((p) => Math.hypot(p.x - x, p.z - z) > m);
  const put = (kind, d, v, scale) => { if (!free(d, v)) return; const [x, z] = frame.place(d, v), tall = kind === 'palm' || kind === 'tree', inner = Math.hypot(d - ROUND, v) < KEEP.round; if (tall && !inner && !opens(d, v)) return; if (tall && !(apart(out.palm, x, z, 1.4) && apart(out.tree, x, z, 3.4))) return;
    out[kind].push({ x, y: land.at(x, z), z, yaw: R() * TAU, scale, tone: [R(), R()] }); };
  // the two sides, each by its own dice, so they do not answer each other
  for (const s of [1, -1]) for (let d = KEEP.from + R() * 9; d < KEEP.to; d += 5 + R() * 8) { if (R() < 0.16) continue; const v = s * (KEEP.bed[0] + 1.2 + (KEEP.bed[1] - KEEP.bed[0] - 2) * (0.5 + 0.5 * Math.sin(d / 17 + s * 2)) * (0.6 + 0.4 * R())), k = R();
    clump(R, put, [d, v], k < 0.3 ? { tall: 'palm', n: 1 + Math.floor(R() * 2.7), shrubs: 7, grass: 9, wide: 4 } : k < 0.5 ? { tall: 'tree', n: 1, shrubs: 8, grass: 8, wide: 4 } : { shrubs: 9 + Math.floor(R() * 7), grass: 12 }); }
  // round the fountain's circle, thickest at its two sides and open where the drive comes in and goes out
  for (let a = R() * 0.2; a < TAU; a += 0.12 + R() * 0.17) { if (Math.abs(Math.sin(a)) < 0.42 || R() < 0.22) continue; const r = KEEP.circle[0] + 2.2 + R() * (KEEP.circle[1] - KEEP.circle[0] - 3), k = R() / (0.55 + 0.45 * Math.abs(Math.sin(a)));
    clump(R, put, [AT + r * Math.cos(a), r * Math.sin(a)], k < 0.26 ? { tall: 'palm', n: 1 + Math.floor(R() * 2.2), shrubs: 7, grass: 8, wide: 3.6 } : k < 0.46 ? { tall: 'tree', shrubs: 7, grass: 7, wide: 3.6 } : { shrubs: 11, grass: 11, wide: 4.2 }); }
  // the round place: one group to one side of the drive's line, and low things over the rest, so that the drive can still be looked through to its end
  for (const [d, v, how] of [[-1.5, 7.2, { tall: 'palm', n: 3, shrubs: 6, grass: 8, wide: 3.5 }], [3, -7.4, { tall: 'tree', n: 1, shrubs: 5, grass: 8, wide: 3.5 }], [0, 0, { shrubs: 16, grass: 34, wide: 8 }]]) clump(R, put, [ROUND + d, v], how);
  return out;
}

// ---- the shapes and what they wear: made once for a kit, let go when the last who asked is gone ----
const made = new WeakMap();
async function plantsFor({ kit, TSL, breathe, shadow }) {
  let have = made.get(kit); if (!have) made.set(kit, have = new Map()); if (have.has(shadow)) { const h = have.get(shadow); h.users++; return h.it; }
  const it = (async () => {
    const [{ plants }, { Leaves, OLIVE, STRAW, leafy, paintSheet, pace }, { thinLeaves }, { partOf }] = await Promise.all([import('../../areas/farms/plants.js'), import('../../areas/farms/leaves.js'), import('../../kit/green.js'), import('../../kit/index.js')]);
    await paintSheet(breathe); const { THREE } = kit, farm = await plants(kit, pace(breathe)), R = rng(23), unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, dome = (p) => unit([p[0] * 1.3, p[1] * 0.9 + 0.3, p[2] * 1.3]);
    // the trunk stays whole at every distance and what is on it thins: two surfaces of one wood
    const wooden = (part) => { const { geometry: g } = part.prims[0], n = 3 * g.userData.wood, cut = (from, to) => { const q = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a); q.setIndex(Array.from(g.index.array).slice(from, to)); return q; }; return [{ geometry: cut(0, n), surface: 'timber' }, { geometry: cut(n, g.index.count), surface: 'husk' }]; };
    const tall = (kind) => partOf(kind, [...wooden(farm[`${kind}_trunk`]), { geometry: farm[`${kind}_leaf`].prims[0].geometry, surface: 'leaf' }]);
    const low = (name, cell, n, how) => { const g = new Leaves(); for (let i = 0; i < n; i++) { const a = i * 2.399963 + R() * 0.8, k = Math.sqrt((i + 0.4) / n), up = unit([Math.cos(a) * k * how.lean, 1 - 0.45 * k * how.lean, Math.sin(a) * k * how.lean]), h = 0.85 + R() * 0.3; g.card(cell, [Math.cos(a) * how.foot * k, -0.05, Math.sin(a) * how.foot * k], up, [-Math.sin(a) + (R() - 0.5), 0, Math.cos(a) + (R() - 0.5)], how.tall * (1 - 0.3 * k) * h, how.wide * h, how.hue.map((c) => c * (0.85 + R() * 0.3)), dome, (p) => Math.min(1, 0.32 + Math.hypot(p[0], p[1] * 0.9, p[2]) * 0.8), how.droop * k); } return partOf(name, [{ geometry: g.geometry(THREE), surface: 'leaf' }]); };
    const parts = { palm: tall('palm'), tree: tall('tree'), shrub: low('shrub', OLIVE, 17, { lean: 1.05, foot: 0.3, tall: 0.95, wide: 0.84, droop: 0.12, hue: [0.150, 0.158, 0.105] }), grass: low('grass', STRAW, 9, { lean: 0.6, foot: 0.14, tall: 0.92, wide: 0.7, droop: 0.16, hue: [0.34, 0.265, 0.145] }) };
    const own = TSL.attribute('aTone', 'vec2'), sprig = leafy(kit, TSL, { shadow, own }), frond = leafy(kit, TSL, { shadow, own, crown: true }), herb = leafy(kit, TSL, { own }); for (const m of [sprig, frond, herb]) m.positionNode = thinLeaves();   // herb: a low plant throws its shade but does not read it back. It is no larger than a few texels of the picture, and would shade itself black
    return { parts, sprig, frond, herb, dispose() { for (const m of [sprig, frond, herb]) m.dispose(); for (const p of Object.values(parts)) p.prims.forEach((q) => q.geometry.dispose()); } }; })();
  have.set(shadow, { it, users: 1 }); it.catch(() => have.delete(shadow)); return it;
}
function letGo({ kit, shadow }) { const have = made.get(kit), h = have && have.get(shadow); if (!h || --h.users) return; have.delete(shadow); h.it.then((p) => p.dispose()); }

const BARK = { palm: { as: 'timber', tint: [0.72, 0.60, 0.48], relief: 1.4, low: [1.2, 0.5], streak: 0 }, tree: { as: 'timber', tint: [0.62, 0.56, 0.50], relief: 1.6 } };
export async function stand(places, tools, { name = 'green' } = {}) {
  const { kit, shadow = null } = tools, { parts, sprig, frond, herb } = await plantsFor({ ...tools, shadow }), kinds = Object.keys(places).filter((k) => places[k].length), group = new kit.THREE.Group(); group.name = name;
  for (const kind of kinds) { const rows = listOf({ [kind]: places[kind] }), dress = (s) => (s === 'leaf' ? (kind === 'palm' ? frond : kind === 'tree' ? sprig : herb) : undefined);
    group.add(kit.list(rows, { [kind]: { part: parts[kind], thin: ['husk', 'leaf'], dress, wear: BARK[kind] ? { timber: BARK[kind], husk: BARK[kind] } : null, shadow } }, { name: `${name}-${kind}` })); if (tools.breathe) await tools.breathe(); }
  return { group, places, dispose() { group.removeFromParent(); group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); letGo({ kit, shadow }); } };
}

export const makeBeds = ({ more = [], ...tools }) => { const all = bedPlaces(tools); for (const m of more) for (const [k, l] of Object.entries(m)) all[k].push(...l); return stand(all, tools, { name: 'drive-green' }); };
