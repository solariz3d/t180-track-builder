// app/home/world/kit/baked.js: A THING MADE IN BLENDER WITH PICTURES OF ITS OWN, stood many times, each copy in a paint of its own. The kit's scanned surfaces tile over any shape; these pictures belong to one
// family of shapes, a sheet for all of them, and hold what a shape of few triangles cannot: seams, dents, grain, rust along an edge, the dark in a corner.
//
//   the sheet     assets/<sheet>_c.dds   the colour with its contact shade in it, and in alpha how rough          assets/<sheet>_n.dds   the bumps (alpha x, green y), in red where there is paint, in blue where bare metal
//   the shape     a node of a .glb, its uv on the sheet, its light version beside it as <name>_far with the same uv. Neither has a wear mask: the pictures have it
//                 What wears the sheet is called `sheet` in the file; any other part of it (a pane) is none of this file's
//   standBaked(part, far, copies, material, { name, at, tile, many }) -> a group. copies: [{ m: Matrix4, paint: [r, g, b, k], foot }]
//     paint       linear, over the sheet's paint: k is what the sheet's own grey there is times to be 1. k 0: no paint, the sheet's own colours times rgb
//     foot        the height of the ground under it, in the list's frame: sand lies on it from there up. Left out: its own origin
//     many        from so many copies on they stand in squares of `tile` metres, each of them light past `at` metres; fewer are one draw
//   coloured(c, painted)   TSL: the sheet's colour in this copy's paint            footOf()   TSL: the height in the world of the ground this copy stands on
// The material is surface.js's baked(sheet, { shadow }); the kit's one call for all of it is kit.baked() (index.js).
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { Lod } from './place.js';

const { attribute, mix, dot, vec3, vec4, float, modelWorldMatrix, step, positionLocal, normalLocal, transformNormal, referenceAttribute } = TSL;
export const coloured = (c, painted) => { const p = attribute('aPaint', 'vec4'); const has = step(float(0.001), p.w); return mix(c.mul(mix(p.xyz, vec3(1), has)), p.xyz.mul(dot(c, vec3(0.2126, 0.7152, 0.0722)).mul(p.w)), painted.mul(has)); };
export const footOf = () => modelWorldMatrix.mul(vec4(0, attribute('aFoot', 'float'), 0, 1)).y;

// one shader however many copies: three writes the number of a mesh's matrices into the shader's text, so they are read here as an attribute (as green.js does for a plant)
export function anyNumber(material) { const rest = material.setupPosition; material.setupPosition = (builder) => { const { object, geometry } = builder; if (!object.isInstancedMesh) return rest.call(material, builder);
  const at = referenceAttribute('instanceMatrix', 'mat4'); positionLocal.assign(at.mul(positionLocal).xyz); normalLocal.assign(transformNormal(normalLocal, at)); return rest.call(material, { object: {}, geometry }); }; return material; }

const V = new THREE.Vector3();
export function standBaked(part, far, copies, material, { name = part.name, at = 14, tile = 16, many = 12 } = {}) {
  const root = new THREE.Group(), squares = new Map(); root.name = `${name}-baked`; root.userData.shapes = [];
  copies.forEach((c) => { const e = c.m.elements, k = far && copies.length >= many ? `${Math.floor(e[12] / tile)},${Math.floor(e[14] / tile)}` : ''; if (!squares.has(k)) squares.set(k, []); squares.get(k).push(c); });
  for (const [k, own] of squares) { const c = new THREE.Vector3(); for (const q of own) c.add(V.setFromMatrixPosition(q.m)); c.divideScalar(own.length);
    const to = new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z), paint = new THREE.InstancedBufferAttribute(new Float32Array(own.flatMap((q) => q.paint)), 4), foot = new THREE.InstancedBufferAttribute(new Float32Array(own.map((q) => (q.foot ?? q.m.elements[13]) - c.y)), 1), ms = own.map((q) => q.m.clone().premultiply(to));
    const stood = (pt) => { const g = new THREE.Group(); g.name = pt.name; for (const { geometry: q } of pt.prims.filter((p) => p.surface === 'sheet')) { const s = new THREE.BufferGeometry(); s.setIndex(q.index); for (const a of ['position', 'normal', 'uv']) s.setAttribute(a, q.attributes[a]); s.setAttribute('aPaint', paint); s.setAttribute('aFoot', foot); root.userData.shapes.push(s);
      const im = new THREE.InstancedMesh(s, material, own.length); im.name = `${name}-${pt.name}`; ms.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingBox(); im.computeBoundingSphere(); g.add(im); } return g; };
    let one = stood(part); if (k) { const l = new Lod(); l.name = name; l.addLevel(one, 0); l.addLevel(stood(far), at, 0.05); one = l; } one.position.copy(c); root.add(one); }
  return root;
}
