// app/home/world/areas/base/far.js: THE AIRFIELD FROM AFAR: every building's far shape joined into one piece a surface (kit.join), and the rock face with fewer triangles.
// The loader shows it in place of the near one from beyond the plan's swap (../index.js). What is laid on the lake (ground.js) belongs to both.
//
//   makeFar({ ctx, kit, parts, places, wear, shine, doors, face, rest }) -> { group, face, dispose }
//   setBack(part)            the shut hangars' far shape with its board further in, for whoever draws it past the first few hundred metres
//     parts    { name: part }   the shapes; `<name>_far` is taken where there is one
//     places   { name: [place] }   what is still seen from there, as layout.js has it: nothing is placed here a second time
//     wear     the surfaces' options by name; shine: { name: material } for what shines by itself; doors: doors.js's skin(), and which parts wear it (is) and how (wear)
//     face     the rock's mesh close to. The far one wears the same material
import { listOf, partOf } from '../../kit/index.js';
import { lighterInSteps } from '../cliffs/lighter.js';

export const FACE_TRIS = 5000;   // of 23 thousand: from 900 m its ledges are a pixel or two
const FAR_TILE = 4000;   // m: one square, so a copy keeps the number, and with it the shade, it has always had

// a few panes wear the solar rows' surface: from there nobody can tell the one dark glass from the other
const ALIKE = { glass: 'solar' };

// THE DEPTH PICTURE cannot tell two things apart from there that stand a metre behind each other. So the dark board behind the shut doors, which keeps the daylight out between them,
// stands further back in its vault, or it is seen instead of the doors
const BACK = 8;   // m
export const setBack = (part) => partOf(part.name, part.prims.map((p) => (p.surface === 'steel' ? { geometry: p.geometry.clone().translate(0, 0, -BACK), surface: p.surface } : p)));

// THE FENCES, 852 panels: over the flat lake a row of them is one straight sheet of wire, in the near one's own material. Panels of one line that touch become one place, pulled long
const PANEL = 6;   // m
export function runs(places) {
  const out = []; for (const p of places) { const q = out.at(-1); if (q && q.z === p.z && Math.abs(p.x - q.to - PANEL / 2) < 0.01) q.to = p.x + PANEL / 2; else out.push({ from: p.x - PANEL / 2, to: p.x + PANEL / 2, y: p.y, z: p.z }); }
  return out.map(({ from, to, y, z }) => ({ x: (from + to) / 2, y, z, yaw: 0, size: [(to - from) / PANEL, 1, 1] }));
}

export async function makeFar({ ctx, kit, parts, places, wear, shine, doors, face, rest }) {
  const { THREE } = ctx, group = new THREE.Group(); group.name = 'base-far';
  const surface = (name) => { const { as = name, ...o } = wear[name] || {}; return kit.surface(as, { ...o, copies: 'joined', far: true }); };
  const dress = (name) => shine[name] || surface(ALIKE[name] || name);
  const onDoor = (name) => { const w = doors.wear[name]; if (!w) return dress(name); const { as = name, ...o } = { ...wear[name], ...w }; return doors.skin(kit.surface(as, { ...o, copies: 'joined', far: true })); };
  const masters = {}, rows = {};
  for (const [n, list] of Object.entries(places)) { masters[n] = { part: parts[`${n}_far`] || parts[n], dress: doors.is.test(n) ? onDoor : dress }; rows[n] = { places: list, tile: FAR_TILE }; }
  if (rows.fence) { masters.fence.part = partOf('fence_far', parts.fence_far.prims.filter((p) => p.surface === 'mesh')); rows.fence.places = runs(places.fence); }
  await rest(); group.add(await kit.joinSoon(rest, listOf(rows), masters, { name: 'base-far', cast: false }));
  const rock = new THREE.Mesh(await lighterInSteps(THREE, face.geometry, { tris: FACE_TRIS, look: 0.8 }, rest), face.material); rock.name = 'base-face'; rock.userData.noShadow = true; group.add(rock);
  return { group, face: rock, dispose: () => rock.geometry.dispose() };
}
