// app/home/world/areas/dam/roofyard.js: THE YARD ON THE POWER STATION'S ROOF, between its two wings and right under the arch: three transformers, each before its own frame, and the pair of frames
// at the west end that the line to the town leaves from. Where each stands is shape.js ROOFYARD; the shapes are the substation's own (assets/lines/yard.glb). Its wires are drawn with all the
// others (../lines/index.js), so they are there from every distance. In the dam's own metres.
import { WEAR, special } from '../lines/index.js';
import { ROOFYARD as Y } from './shape.js';

export const LAMPS = [[-22, 12], [46, 12]].map(([x, z]) => ({ x, y: Y.y + 13, z, power: 26, reach: 52, colour: [1, 0.78, 0.5] }));   // two for the place's shadow: they light the yard and the arch's foot behind it
// -> { near, far, bulbs }: near and far go into the dam's two versions, bulbs into both
export async function roofYard({ ctx, kit, shadow, rest }) {
  const { THREE } = ctx, G = await kit.load('lines/yard.glb'), near = new THREE.Group(), far = new THREE.Group(), on = (l) => l.map(({ x, z, yaw = 0 }) => ({ x, y: Y.y, z, yaw })), lamps = Y.lamps.map((l) => ({ ...l, yaw: Math.PI }));
  for (const [n, l] of [['gantry', Y.frames], ['transformer', Y.transformers], ['lamp', lamps]]) { await rest(); near.add(special({ ...ctx, kit }, kit.many(G[n], on(l), { far: G[`${n}_far`], farAt: 260, tile: 200, shadow, wear: WEAR }))); }
  for (const [n, l] of [['gantry', Y.frames], ['transformer', Y.transformers]]) { await rest(); far.add(kit.many(G[`${n}_far`], on(l), { tile: 200, shadow, cast: false, wear: WEAR })); }
  const g = new THREE.IcosahedronGeometry(0.42, 1), bulbs = new THREE.InstancedMesh(g, kit.glow([1, 0.76, 0.46], { power: 8 }), lamps.length), M = new THREE.Matrix4(); lamps.forEach((l, i) => bulbs.setMatrixAt(i, M.makeTranslation(l.x, Y.y + 8.9, l.z - 2))); bulbs.computeBoundingSphere(); bulbs.userData.noShadow = true; bulbs.name = 'roof-lamps';
  far.traverse((o) => { o.userData.noShadow = true; }); return { near, far, bulbs, dispose() { g.dispose(); } };
}
