// app/home/world/hub/noise.js: THE NOISE OF EVERY SURFACE HERE, three's own mx_noise_float (Perlin's, in three dimensions), number for number, for less than half the work.
//
//   noise(p) -> float, about -1 to 1     p a vec3 (a vec2 has another pattern in three: not taken here)
//   only(yes, make) -> float             make() where yes holds, else 0, and not worked out there
//   cells()  the picture it reads, for whoever sends it to the card ahead
//
// A point lies in a cell of a lattice, and each of the cell's eight corners was dealt one of sixteen slopes. Which one is a long sum over whole numbers, and with a dozen noises on a
// concrete face that sum, eight times over for each, was the dearest thing the hub drew. But it never changes. So it is done once, here, and what is left of it, four bits a corner,
// lies in one picture: a texel a cell, its eight corners in one whole number. A pixel reads one texel and lays its way between the corners as three does.
//
// The picture is SIZE cells each way, from LOW up. The large slow patterns lie inside it. A cell outside has its number worked out there and then, four corners at a time, so the pattern
// is three's everywhere: a vein of marble lies where it lay.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
const { Fn, If, vec3, ivec3, uint, float, floor, texture3DLoad, wgslFn } = TSL;

export const SIZE = 128, LOW = -58;   // cells; the hub's patterns are pushed a little to the far side of nought, so its middle is
const spin = (x, k) => (x << k) | (x >>> (32 - k));
// Bob Jenkins' last mixing, as three has it for three whole numbers; of what comes out only the last four bits are asked for
export function slopeAt(x, y, z) {
  const seed = (0xdeadbeef + (3 << 2) + 13) | 0; let a = (seed + x) | 0, b = (seed + y) | 0, c = (seed + z) | 0;
  c ^= b; c = (c - spin(b, 14)) | 0; a ^= c; a = (a - spin(c, 11)) | 0; b ^= a; b = (b - spin(a, 25)) | 0; c ^= b; c = (c - spin(b, 16)) | 0;
  a ^= c; a = (a - spin(c, 4)) | 0; b ^= a; b = (b - spin(a, 14)) | 0; c ^= b; c = (c - spin(b, 24)) | 0; return c & 15;
}
// a cell's number: corner k, x first, then y, then z, in the four bits from 4 k up
export function cellNumbers() {
  const n = SIZE, m = n - 1, one = new Uint8Array(n * n * n), out = new Uint32Array(n * n * n), whole = (i) => ((i - LOW) & m) + LOW;
  for (let k = 0, o = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, o++) one[o] = slopeAt(whole(i), whole(j), whole(k));
  for (let k = 0, o = 0; k < n; k++) { const k1 = (k + 1 & m) * n * n, k0 = k * n * n; for (let j = 0; j < n; j++) { const a = k0 + j * n, b = k0 + (j + 1 & m) * n, c = k1 + j * n, d = k1 + (j + 1 & m) * n;
    for (let i = 0; i < n; i++, o++) { const i1 = i + 1 & m; out[o] = one[a + i] | one[a + i1] << 4 | one[b + i] << 8 | one[b + i1] << 12 | one[c + i] << 16 | one[c + i1] << 20 | one[d + i] << 24 | one[d + i1] << 28; } } }
  return out;
}
let picture = null;
export function cells() {
  if (picture) return picture;
  picture = new THREE.Data3DTexture(cellNumbers(), SIZE, SIZE, SIZE); picture.format = THREE.RedIntegerFormat; picture.type = THREE.UnsignedIntType;
  picture.magFilter = picture.minFilter = THREE.NearestFilter; picture.generateMipmaps = false; picture.needsUpdate = true; return picture;
}

// a cell's number worked out on the card: slopeAt for four corners at once, twice
const SEED = (0xdeadbeef + (3 << 2) + 13) >>> 0, mixed = (p, q, k) => `${p} = ( ${p} ^ ${q} ) - ( ( ${q} << vec4<u32>( ${k}u ) ) | ( ${q} >> vec4<u32>( ${32 - k}u ) ) );`;
const dealt = wgslFn(`fn hubNoiseDealt( x : vec4<u32>, y : vec4<u32>, z : vec4<u32> ) -> vec4<u32> {
  let seed = vec4<u32>( ${SEED}u ); var a = seed + x; var b = seed + y; var c = seed + z;
  ${[['c', 'b', 14], ['a', 'c', 11], ['b', 'a', 25], ['c', 'b', 16], ['a', 'c', 4], ['b', 'a', 14], ['c', 'b', 24]].map((m) => mixed(...m)).join(' ')}
  return c & vec4<u32>( 15u );
}`);
const numberOf = wgslFn(`fn hubNoiseCell( c : vec3<i32> ) -> u32 {
  let o = vec3<u32>( c ); let x = vec4<u32>( o.x, o.x + 1u, o.x, o.x + 1u ); let y = vec4<u32>( o.y, o.y, o.y + 1u, o.y + 1u );
  let s = ( hubNoiseDealt( x, y, vec4<u32>( o.z ) ) << vec4<u32>( 0u, 4u, 8u, 12u ) ) | ( hubNoiseDealt( x, y, vec4<u32>( o.z + 1u ) ) << vec4<u32>( 16u, 20u, 24u, 28u ) );
  return s.x | s.y | s.z | s.w;
}`, [dealt]);
// four corners at a time: how far each lifts the point, along the slope it was dealt
const lift = wgslFn(`fn hubNoiseLift( h : vec4<u32>, x : vec4<f32>, y : vec4<f32>, z : vec4<f32> ) -> vec4<f32> {
  let u = select( y, x, h < vec4<u32>( 8u ) );
  let v = select( select( z, x, ( h == vec4<u32>( 12u ) ) | ( h == vec4<u32>( 14u ) ) ), y, h < vec4<u32>( 4u ) );
  return select( u, -u, ( h & vec4<u32>( 1u ) ) != vec4<u32>( 0u ) ) + select( v, -v, ( h & vec4<u32>( 2u ) ) != vec4<u32>( 0u ) );
}`);
const between = wgslFn(`fn hubNoise( cell : u32, f : vec3<f32> ) -> f32 {
  let s = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
  let x = vec4<f32>( f.x, f.x - 1.0, f.x, f.x - 1.0 );
  let y = vec4<f32>( f.y, f.y, f.y - 1.0, f.y - 1.0 );
  let a = hubNoiseLift( ( vec4<u32>( cell ) >> vec4<u32>( 0u, 4u, 8u, 12u ) ) & vec4<u32>( 15u ), x, y, vec4<f32>( f.z ) );
  let b = hubNoiseLift( ( vec4<u32>( cell ) >> vec4<u32>( 16u, 20u, 24u, 28u ) ) & vec4<u32>( 15u ), x, y, vec4<f32>( f.z - 1.0 ) );
  let m = mix( a, b, s.z );
  let n = mix( m.xy, m.zw, s.y );
  return 0.982 * mix( n.x, n.y, s.x );
}`, [lift]);

// (the picture's last cell each way shares corners with its first, which is not so in three: it counts as outside)
/** a share of a surface worked out only where `yes` holds, else nought. In what `make` gives: no fwidth, dFdx or picture read with slopes of its own; and what it shares with the rest is
 *  held in a variable (toVar) before it */
export const only = (yes, make) => { const v = float(0).toVar(); If(yes, () => { v.assign(make()); }); return v; };
export const noise = (p) => Fn(() => { const q = vec3(p).toVar(), c = floor(q).toVar(), i = ivec3(c).toVar(), cell = uint(0).toVar(), off = c.sub(LOW + SIZE / 2 - 1).abs().toVar();
  If(off.x.max(off.y).max(off.z).lessThan(SIZE / 2 - 0.5), () => { cell.assign(texture3DLoad(cells(), i.bitAnd(ivec3(SIZE - 1))).x); }).Else(() => { cell.assign(numberOf(i)); });
  return between(cell, q.sub(c)); })();
