// app/home/world/noise_short.js: THREE'S NOISE, THE SAME NUMBERS, IN A TEXT THE CARD'S COMPILER IS SOON DONE WITH.
//
//   SHORT              three's TSL, whole, with this mx_noise_float in the place of its own: what the desert hands to its places
//   mx_noise_float(p, amplitude, pivot)     as three's: p a vec2 or a vec3
//   mx_worley_noise_float(p)                as three's, for a vec3 and nothing else
//
// three asks each corner of a point's cell by itself: eight sums over whole numbers in space, four on the flat, each some forty steps. The compiler writes a function out wherever it is called,
// so a surface with thirty noises was near two hundred and forty such sums, and the shader took one to two seconds to build. Here four corners go through one sum, side by side.
// The sums and their order are three's, so a crack or a vein lies where it lay. (hub/noise.js reads its corners from a picture and is cheaper to draw; it takes a binding, and only the hub's own patterns lie in it.)
import * as TSL from '../../vendor/three/build/three.tsl.js';
const { Fn, uv, wgslFn } = TSL;

const seed = (n) => (0xdeadbeef + (n << 2) + 13) >>> 0;   // for n whole numbers, as three has it
// Bob Jenkins' last mixing, four at a time
const mixing = [['c', 'b', 14], ['a', 'c', 11], ['b', 'a', 25], ['c', 'b', 16], ['a', 'c', 4], ['b', 'a', 14], ['c', 'b', 24]].map(([p, q, k]) => `${p} = ( ${p} ^ ${q} ) - ( ( ${q} << vec4<u32>( ${k}u ) ) | ( ${q} >> vec4<u32>( ${32 - k}u ) ) );`).join(' ');
const turned = 'select( u, -u, ( h & vec4<u32>( 1u ) ) != vec4<u32>( 0u ) ) + select( v, -v, ( h & vec4<u32>( 2u ) ) != vec4<u32>( 0u ) )';
// how far each of four corners in one level lifts the point, along the slope it was dealt
const level = wgslFn(`fn shortNoiseLevel( X : vec4<u32>, Y : vec4<u32>, Z : u32, x : vec4<f32>, y : vec4<f32>, z : f32 ) -> vec4<f32> {
  let s = vec4<u32>( ${seed(3)}u ); var a = s + X; var b = s + Y; var c = s + vec4<u32>( Z ); ${mixing}
  let h = c & vec4<u32>( 15u ); let u = select( y, x, h < vec4<u32>( 8u ) );
  let v = select( select( vec4<f32>( z ), x, ( h == vec4<u32>( 12u ) ) | ( h == vec4<u32>( 14u ) ) ), y, h < vec4<u32>( 4u ) );
  return ${turned};
}`);
const inSpace = wgslFn(`fn shortNoise3( p : vec3<f32> ) -> f32 {
  let low = floor( p ); let c = bitcast<vec3<u32>>( vec3<i32>( low ) ); let f = p - low; let s = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
  let X = vec4<u32>( c.x, c.x + 1u, c.x, c.x + 1u ); let Y = vec4<u32>( c.y, c.y, c.y + 1u, c.y + 1u );
  let x = vec4<f32>( f.x, f.x - 1.0, f.x, f.x - 1.0 ); let y = vec4<f32>( f.y, f.y, f.y - 1.0, f.y - 1.0 );
  var sum = 0.0;   // the level under the point and the one over it, a turn each: the compiler then has one of them to write out
  for ( var k = 0; k < 2; k ++ ) { let a = shortNoiseLevel( X, Y, c.z + u32( k ), x, y, f.z - f32( k ) ); let g = a.xz * ( 1.0 - s.x ) + a.yw * s.x; sum = sum + ( g.x * ( 1.0 - s.y ) + g.y * s.y ) * select( 1.0 - s.z, s.z, k == 1 ); }
  return sum * 0.982;
}`, [level]);
const onFlat = wgslFn(`fn shortNoise2( p : vec2<f32> ) -> f32 {
  let low = floor( p ); let q = bitcast<vec2<u32>>( vec2<i32>( low ) ); let f = p - low; let r = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
  let s = vec4<u32>( ${seed(2)}u ); var a = s + vec4<u32>( q.x, q.x + 1u, q.x, q.x + 1u ); var b = s + vec4<u32>( q.y, q.y, q.y + 1u, q.y + 1u ); var c = s; ${mixing}
  let x = vec4<f32>( f.x, f.x - 1.0, f.x, f.x - 1.0 ); let y = vec4<f32>( f.y, f.y, f.y - 1.0, f.y - 1.0 ); let h = c & vec4<u32>( 7u );
  let u = select( y, x, h < vec4<u32>( 4u ) ); let v = 2.0 * select( x, y, h < vec4<u32>( 4u ) ); let l = ${turned};
  let g = l.xz * ( 1.0 - r.x ) + l.yw * r.x; return ( g.x * ( 1.0 - r.y ) + g.y * r.y ) * 0.6616;
}`);
// how far a point is from the nearest of the points dealt one to a cell: three asks each of the 27 cells round it twice, and three sums each time
const nearest = wgslFn(`fn shortWorley3( p : vec3<f32> ) -> f32 {
  let low = floor( p ); let home = vec3<i32>( low ); let f = p - low; var best = 1e6;
  for ( var i = 0; i < 27; i ++ ) { let o = vec3<i32>( i / 9 - 1, ( i / 3 ) % 3 - 1, i % 3 - 1 ); let q = bitcast<vec3<u32>>( home + o ) + vec3<u32>( ${seed(4)}u );
    var x = q.x; var y = q.y; var z = q.z; ${[['x', 'z', 'y', 4], ['y', 'x', 'z', 6], ['z', 'y', 'x', 8], ['x', 'z', 'y', 16], ['y', 'x', 'z', 19], ['z', 'y', 'x', 4]].map(([a, b, d, k]) => `${a} = ( ${a} - ${b} ) ^ ( ( ${b} << ${k}u ) | ( ${b} >> ${32 - k}u ) ); ${b} = ${b} + ${d};`).join(' ')}
    var a = vec3<u32>( x, x + 1u, x + 2u ); var b = vec3<u32>( y ); var c = vec3<u32>( z ); ${mixing.replaceAll('vec4', 'vec3')}
    let d = vec3<f32>( o ) + ( vec3<f32>( c ) / 4294967295.0 - 0.5 + 0.5 ) - f; best = min( best, dot( d, d ) ); }
  return sqrt( best );
}`);
// Written into the surface itself. three keeps a function that has a layout (setLayout) from one shader to the next and forgets there what it calls: the second surface would not build. So do not call this
// noise inside such a function either
const either = Fn(([p], builder) => (p.getNodeType(builder) === 'vec2' ? onFlat(p) : inSpace(p)));
export const mx_noise_float = (texcoord = uv(), amplitude = 1, pivot = 0) => either(texcoord.convert('vec2|vec3')).mul(amplitude).add(pivot);
// only as it is used here: in space, three's own scatter and its plain distance
export const mx_worley_noise_float = (p, ...more) => { if (more.length) throw new Error('noise_short: the cell noise is made for a place alone'); return nearest(p); };
export const TEXTS = { inSpace, onFlat, nearest };   // for the test that lays them beside three's
export const SHORT = { ...TSL, mx_noise_float, mx_worley_noise_float };
