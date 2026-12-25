// app/home/world/kit/reads.js: A SHAPE'S NUMBERS READ STRAIGHT FROM THEIR ARRAYS. three asks for each through a call that knows every kind of attribute, and for a shape of a
// hundred thousand points that alone holds a frame. The places are made while the hub is drawn, so what the kit does to a whole shape at once goes through here.
//
//   rowsOf(attribute)   { a, step, from }: component q of point i is a[i * step + from + q], the number attribute.getComponent(i, q) gives
//   bound(geometry)     its boundingBox and boundingSphere, the same numbers three's own two calls make
import * as THREE from '../../../vendor/three/build/three.webgpu.js';

export function rowsOf(t) {
  if (!t.normalized) return t.isInterleavedBufferAttribute ? { a: t.data.array, step: t.data.stride, from: t.offset } : { a: t.array, step: t.itemSize, from: 0 };
  const n = t.itemSize, a = new Float64Array(t.count * n); for (let i = 0; i < t.count; i++) for (let q = 0; q < n; q++) a[i * n + q] = t.getComponent(i, q);   // packed numbers mean something else than they hold
  return { a, step: n, from: 0 };
}

export function bound(g) {
  const p = g.attributes.position, m = g.morphAttributes.position; if (!p || !p.count || (m && m.length)) { g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
  const { a, step, from } = rowsOf(p), end = from + p.count * step; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, bad = false;
  for (let o = from; o < end; o += step) { const x = a[o], y = a[o + 1], z = a[o + 2]; if (x !== x || y !== y || z !== z) { bad = true; break; } if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  if (bad) { g.computeBoundingBox(); g.computeBoundingSphere(); return g; }   // three says what is wrong with it
  const box = g.boundingBox || (g.boundingBox = new THREE.Box3()), ball = g.boundingSphere || (g.boundingSphere = new THREE.Sphere()); box.min.set(x0, y0, z0); box.max.set(x1, y1, z1); box.getCenter(ball.center);
  const { x: cx, y: cy, z: cz } = ball.center; let far = 0; for (let o = from; o < end; o += step) { const x = cx - a[o], y = cy - a[o + 1], z = cz - a[o + 2], d = x * x + y * y + z * z; if (d > far) far = d; }
  ball.radius = Math.sqrt(far); return g;
}
