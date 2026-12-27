// app/home/world/areas/old_race/sand.js: SAND THAT PEOPLE OR THE WIND HAVE HEAPED: a sheet over a ring or a line, coloured by the land's own skin, so it runs into the ground without a seam.
//   sheet(over, down, at)       a grid: at(i / over, j / down) -> [x, y, z] in the area's own metres. Where it goes under the land it is hidden: let its edges dive
//   sandy(ctx, sheets, name)    -> { mesh, own }   one mesh for all of them, the same from near and far
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../../vendor/three/addons/utils/BufferGeometryUtils.js';

export function sheet(over, down, at) { const p = [], ix = [];
  for (let i = 0; i <= over; i++) for (let j = 0; j <= down; j++) p.push(...at(i / over, j / down));
  for (let i = 0; i < over; i++) for (let j = 0; j < down; j++) { const a = i * (down + 1) + j, b = a + down + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  if (g.attributes.normal.getY(Math.floor(p.length / 6)) < 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]]; g.computeVertexNormals(); }   // whichever way round it was given, its face is up
  return g; }

export function sandy(ctx, sheets, name) { const { lit, onLand = lit, fog, skin } = ctx.light, g = mergeGeometries(sheets), m = new THREE.MeshBasicNodeMaterial(); m.name = `${name}-sand`; m.setupEnvironment = () => null; sheets.forEach((s) => s.dispose());
  m.colorNode = TSL.Fn(() => { const P = TSL.positionWorld, k = skin(P, TSL.normalize(TSL.normalWorld), TSL.vec2(0, 0)); return fog(onLand(k.alb.mul(k.ao), k.N, P), P); })();
  const mesh = new THREE.Mesh(g, m); mesh.name = m.name; mesh.userData.noShadow = true; return { mesh, own: [g, m] }; }
