// app/home/world/hub/noise.js: THE NOISE OF EVERY SURFACE HERE, three's own mx_noise_float (Perlin's, in three dimensions) worked out number for number, but
// quick to make ready. Three's writes the sum for a cell's eight corners out eight times, and the browser's shader compiler copies a function into every place
// that calls it: a surface with fifteen noises held a hundred and twenty copies of one hash and took seconds to compile. Here the corners are walked in a loop,
// so each call holds the hash once. The same corners, the same order of sums, the same picture.
//
//   noise(p) -> float, about -1 to 1     p a vec3 (a vec2 has another pattern in three: not taken here)
import * as TSL from '../../../vendor/three/build/three.tsl.js';
const { Fn, Loop, array, int, uint, float, vec3, floor, select } = TSL;

const spin = (x, k) => x.shiftLeft(uint(k)).bitOr(x.shiftRight(uint(32 - k)));
// Bob Jenkins' last mixing, as three has it for three whole numbers
const hash = Fn(([x, y, z]) => {
  const seed = uint(0xdeadbeef + (3 << 2) + 13), a = seed.add(uint(x)).toVar(), b = seed.add(uint(y)).toVar(), c = seed.add(uint(z)).toVar();
  for (const [p, q, k] of [[c, b, 14], [a, c, 11], [b, a, 25], [c, b, 16], [a, c, 4], [b, a, 14], [c, b, 24]]) { p.bitXorAssign(q); p.subAssign(spin(q, k)); }
  return c;
}).setLayout({ name: 'hubNoiseHash', type: 'uint', inputs: [{ name: 'x', type: 'int' }, { name: 'y', type: 'int' }, { name: 'z', type: 'int' }] });
const slope = Fn(([n, x, y, z]) => {   // the slope a corner was dealt, along (x, y, z)
  const h = n.bitAnd(uint(15)).toVar(), u = select(h.lessThan(uint(8)), x, y).toVar(), v = select(h.lessThan(uint(4)), y, select(h.equal(uint(12)).or(h.equal(uint(14))), x, z)).toVar();
  return select(h.bitAnd(uint(1)).notEqual(uint(0)), u.negate(), u).add(select(h.bitAnd(uint(2)).notEqual(uint(0)), v.negate(), v));
}).setLayout({ name: 'hubNoiseSlope', type: 'float', inputs: [{ name: 'n', type: 'uint' }, { name: 'x', type: 'float' }, { name: 'y', type: 'float' }, { name: 'z', type: 'float' }] });

const perlin = Fn(([p]) => {
  const c = [p.x, p.y, p.z].map((v) => int(floor(v)).toVar()), f = [p.x, p.y, p.z].map((v, i) => v.sub(float(c[i])).toVar());
  const [s, t, r] = f.map((q) => q.mul(q).mul(q).mul(q.mul(q.mul(6).sub(15)).add(10)).toVar()), g = array('float', 8).toVar();
  Loop({ start: int(0), end: int(8), type: 'int', condition: '<' }, ({ i }) => {
    const o = [i.bitAnd(int(1)), i.shiftRight(uint(1)).bitAnd(int(1)), i.shiftRight(uint(2))].map((v) => v.toVar());
    g.element(i).assign(slope(hash(c[0].add(o[0]), c[1].add(o[1]), c[2].add(o[2])), f[0].sub(float(o[0])), f[1].sub(float(o[1])), f[2].sub(float(o[2]))));
  });
  const e = (k) => g.element(int(k)), s1 = float(1).sub(s), t1 = float(1).sub(t), r1 = float(1).sub(r);
  const side = (k) => t1.mul(e(k).mul(s1).add(e(k + 1).mul(s))).add(t.mul(e(k + 2).mul(s1).add(e(k + 3).mul(s))));
  return float(0.982).mul(r1.mul(side(0)).add(r.mul(side(4))));
}).setLayout({ name: 'hubNoise', type: 'float', inputs: [{ name: 'p', type: 'vec3' }] });

export const noise = (p) => perlin(vec3(p));
